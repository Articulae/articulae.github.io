import io
import os
import struct
import wave
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.acoustics import features, load
from app.main import create_app, mono_pcm
from app.models import verify
from app.trajectory import CHANNELS, Calibration, Inverter, activity, check_points, fit


def wav(samples=None, rate=16000):
    if samples is None:
        samples = np.sin(np.arange(16000) * 0.085) * 0.4
    buf = io.BytesIO()
    with wave.open(buf, "wb") as stream:
        stream.setparams((1, 2, rate, len(samples), "NONE", "uncompressed"))
        stream.writeframes((samples * 32767).astype("<i2").tobytes())
    return buf.getvalue()


def post(client, content):
    return client.post("/infer", headers={"Content-Type": "audio/wav"}, content=content)


class TestEngine:
    def infer(self, audio):
        return [{"timestampMs": 0, **{key: {"x": 0.5, "y": 0.5} for key in CHANNELS}}]


def test_inactive_by_default(monkeypatch):
    monkeypatch.delenv("AAI_PROVIDER", raising=False)
    with TestClient(create_app()) as client:
        assert client.get("/health").json() == {"ready": False}
        assert post(client, wav()).status_code == 503


@pytest.mark.parametrize(
    "data",
    [
        b"",
        wav(np.zeros(16000)),
        wav(rate=8000),
        wav(np.ones(100)),
        wav(np.ones(320001)),
        wav()[:-1],
        wav()[:-2],
        b"X" + wav()[1:],
        wav()[:20] + struct.pack("<H", 3) + wav()[22:],
        wav(np.tile([1.0, -1.0], 4000)),
    ],
)
def test_reject_invalid_audio(data):
    with TestClient(create_app(TestEngine)) as client:
        assert post(client, data).status_code == (413 if len(data) > 640044 else 400)


def test_success_no_retention_and_limit():
    with TestClient(create_app(TestEngine)) as client:
        assert client.get("/health").json() == {"ready": True}
        assert client.post("/infer", content=wav()).status_code == 415
        response = post(client, wav())
        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-store"
        assert set(response.json()["frames"][0]) == set(CHANNELS) | {"timestampMs"}
        client.app.state.busy = True
        assert post(client, wav()).status_code == 429


def test_no_exception_data():
    class Bad:
        def infer(self, _):
            raise RuntimeError("must not serialize details")

    with TestClient(create_app(Bad)) as client:
        result = post(client, wav())
        assert result.status_code == 503 and "serialize" not in result.text


def test_checkpoint_validation(tmp_path, monkeypatch):
    monkeypatch.setenv("AAI_MODELS", str(tmp_path))
    directory = tmp_path / "corpus"
    directory.mkdir()
    (directory / "corpus_dependent.pt").write_bytes(b"bad")
    with pytest.raises(ValueError):
        verify("corpus")
    with pytest.raises(ValueError):
        verify("other")


def test_cepstra_context_and_edges():
    audio = mono_pcm(wav())
    x = features(audio)
    assert x.shape == (101, 429)
    assert np.isfinite(x).all()
    np.testing.assert_allclose(x[0, :195], 0)
    np.testing.assert_allclose(x[1, :-39], x[0, 39:])
    assert activity(np.zeros(16000), 101, 100).max() == 0
    assert activity(audio, 101, 100).min() > 0.98


def test_calibration_is_checked_and_preserves_short_closures():
    x = np.random.default_rng(29).normal(size=(125, 12))
    y = np.clip(x * 0.14 + 0.5, 0, 1)
    data = fit("test", x, y, [0.5] * 12)
    calibration = Calibration("test", data)
    x[63, 0] = 3.3
    points = calibration(x)
    assert points.shape == x.shape
    assert points[63, 0] > 0.8 and points.max() <= 1 and points.min() >= 0
    assert np.all(points[:, 7] >= points[:, 9])
    with pytest.raises(ValueError):
        Calibration("wrong", data)
    data["scale"][0] = 0
    with pytest.raises(ValueError):
        Calibration("test", data)


@pytest.mark.parametrize(
    "x", [np.zeros((100, 11)), np.full((100, 12), np.nan), np.zeros((319, 12))]
)
def test_guard_model_output(x):
    with pytest.raises(ValueError):
        check_points(x, 16000, 100)


@pytest.mark.parametrize("name", os.environ.get("AAI_TEST_MODELS", "").split(","))
def test_real_models(name):
    if not name:
        pytest.skip("Set AAI_TEST_MODELS=corpus,sparc after installing both weight sets")
    import soundfile as sf
    from scipy.signal import resample_poly

    example = Path(__file__).resolve().parents[3] / "tests/fixtures/i-think-so.wav"
    x, rate = sf.read(example, dtype="float32")
    x = resample_poly(x, 16000, rate)
    engine = Inverter(load(name))
    with TestClient(create_app(lambda: engine)) as client:
        response = post(client, wav(x))
        assert response.status_code == 200
        frames = response.json()["frames"]
        times = np.array([row["timestampMs"] for row in frames])
        assert times[0] == 0 and times[-1] <= len(x) / 16
        assert np.all(np.diff(times) == 1000 / engine.model.hz)
        assert abs(times[-1] - len(x) / 16) < 55
        for key in CHANNELS:
            points = np.array([[row[key]["x"], row[key]["y"]] for row in frames])
            assert np.isfinite(points).all() and points.min() >= 0 and points.max() <= 1
            assert np.ptp(points, axis=0).max() > 0.005
        assert all("confidence" not in row for row in frames)
        reverse = post(client, wav(x[::-1]))
        assert reverse.status_code == 200
        assert reverse.json() != response.json()
