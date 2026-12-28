"""Private loopback inference API. Start only behind the consent-checking web app."""

import asyncio
import os
import struct
from contextlib import asynccontextmanager

import numpy as np
from fastapi import FastAPI, HTTPException, Request

from .acoustics import SAMPLE_RATE, load
from .trajectory import Inverter

MAX_BYTES = 44 + 20 * SAMPLE_RATE * 2
MIN_BYTES = 44 + SAMPLE_RATE // 5


def mono_pcm(data: bytes):
    size = len(data)
    if size < MIN_BYTES or size > MAX_BYTES or size % 2:
        raise ValueError("Recording duration outside limits")
    header = struct.pack(
        "<4sI8sIHHIIHH4sI",
        b"RIFF",
        size - 8,
        b"WAVEfmt ",
        16,
        1,
        1,
        SAMPLE_RATE,
        SAMPLE_RATE * 2,
        2,
        16,
        b"data",
        size - 44,
    )
    if data[:44] != header:
        raise ValueError("Expected mono PCM16 WAV at 16 kHz")
    x = np.frombuffer(data, dtype="<i2", offset=44).astype(np.float32) / 32768
    if x.std() < 0.001 or (np.abs(x) > 0.997).mean() > 0.1:
        raise ValueError("Unusable signal")
    return x


def configured_engine():
    provider = os.getenv("AAI_PROVIDER", "").strip()
    return Inverter(load(provider)) if provider else None


def create_app(factory=configured_engine):
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # Configuration and integrity errors fail at startup, before any
        # requests can reach the model. No auto-download or silent fallback.
        app.state.engine = factory()
        app.state.busy = False
        try:
            yield
        finally:
            app.state.engine = None

    api = FastAPI(
        title="Articula inversion",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )

    @api.middleware("http")
    async def no_store(request, call_next):
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        return response

    @api.get("/health")
    async def health():
        return {"ready": api.state.engine is not None}

    @api.post("/infer")
    async def infer(request: Request):
        engine = api.state.engine
        if engine is None:
            raise HTTPException(503, "No model installed")
        if api.state.busy:
            raise HTTPException(429, "Please try again")
        if request.headers.get("content-type") != "audio/wav":
            raise HTTPException(415, "Expected audio/wav")
        size = request.headers.get("content-length", "")
        if size and (not size.isdigit() or len(size) > 7 or int(size) > MAX_BYTES):
            raise HTTPException(413, "Recording too large")
        body = bytearray()
        try:
            async with asyncio.timeout(8):
                async for chunk in request.stream():
                    if len(body) + len(chunk) > MAX_BYTES:
                        raise HTTPException(413, "Recording too large")
                    body.extend(chunk)
        except TimeoutError:
            raise HTTPException(408, "Request timed out") from None
        try:
            pcm = mono_pcm(body)
        except ValueError:
            raise HTTPException(400, "Invalid or unusable recording") from None
        if api.state.busy:
            raise HTTPException(429, "Please try again")
        api.state.busy = True
        work = asyncio.create_task(asyncio.to_thread(engine.infer, pcm))

        def released(task):
            api.state.busy = False
            if not task.cancelled():
                task.exception()

        # Native inference cannot be forcefully interrupted from Python.
        # Retain the concurrency slot until the worker really has exited.
        work.add_done_callback(released)
        try:
            frames = await asyncio.wait_for(asyncio.shield(work), timeout=16)
        except TimeoutError:
            raise HTTPException(504, "Inference timeout") from None
        except Exception:
            raise HTTPException(503, "Estimation unavailable") from None
        return {"frames": frames}

    return api


app = create_app()
