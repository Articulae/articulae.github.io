"""Unitless mappings for the teaching rig, with no physical scale or confidence."""

import json
from pathlib import Path

import numpy as np

from .acoustics import SAMPLE_RATE
from .models import ROOT

CHANNELS = ("tongueTip", "tongueBody", "tongueDorsum", "upperLip", "lowerLip", "jaw")


def check_points(values, samples, hz):
    points = np.asarray(values, dtype=np.float64)
    if (
        points.ndim != 2
        or points.shape[1] != 12
        or not np.isfinite(points).all()
        or abs(len(points) - samples * hz / SAMPLE_RATE) > 2
        or len(points) < 2
    ):
        raise ValueError("Model returned invalid trajectories")
    return points


def activity(audio, count, hz):
    """Return to a neutral display during long pauses, leaving brief holds."""
    width = SAMPLE_RATE // hz
    radius = int(0.074 * SAMPLE_RATE)
    power = np.r_[0.0, np.cumsum(np.square(audio, dtype=np.float64))]
    pos = np.arange(count) * width
    lo, hi = np.maximum(pos - radius, 0), np.minimum(pos + radius, len(audio))
    rms = np.sqrt((power[hi] - power[lo]) / (hi - lo))
    return np.clip((rms - 0.001) / 0.007, 0, 1)[:, None]


def fit(provider, x, y, neutral):
    mean = x.mean(0)
    scale = np.maximum(x.std(0), 1e-6)
    target = y.mean(0)
    inputs = (x - mean) / scale
    # Regularise cross-channel coupling. Sensor traces and rig axes use
    # different origins, scales, and directions. A global affine mapping is
    # more stable than independently stretching every recorded utterance.
    penalty = len(x) * 0.025
    coeff = np.linalg.solve(inputs.T @ inputs + np.eye(12) * penalty, inputs.T @ (y - target))
    return {
        "provider": provider,
        "version": 1,
        "neutral": neutral,
        **{
            name: a.round(8).tolist()
            for name, a in (("mean", mean), ("scale", scale), ("target", target), ("coeff", coeff))
        },
    }


class Calibration:
    def __init__(self, provider: str, data: dict):
        if data.get("provider") != provider or data.get("version") != 1:
            raise ValueError("Calibration and model mismatch")
        for field in ("mean", "scale", "target", "coeff", "neutral"):
            value = np.asarray(data[field], dtype=float)
            if (
                value.shape != ((12, 12) if field == "coeff" else (12,))
                or not np.isfinite(value).all()
            ):
                raise ValueError("Invalid calibration")
            setattr(self, field, value)
        if (self.scale <= 0).any():
            raise ValueError("Invalid calibration scale")

    def __call__(self, raw):
        normal = np.clip((raw - self.mean) / self.scale, -4, 4)
        mapped = normal @ self.coeff + self.target
        # Dampen frame jitter without averaging over a stop closure.
        padded = np.pad(mapped, ((1, 1), (0, 0)), mode="edge")
        delta = (padded[2:] + padded[:-2]) / 2 - mapped
        mapped += np.clip(delta * 0.24, -0.018, 0.018)
        mapped[:, 7] = np.maximum(0.5, mapped[:, 7])
        mapped[:, 9] = np.minimum(0.5, mapped[:, 9])
        return np.clip(mapped, 0, 1)


class Inverter:
    def __init__(self, model, calibration: Path | None = None):
        self.model = model
        file = calibration or ROOT / "calibration" / f"{model.name}.json"
        self.mapping = Calibration(model.name, json.loads(file.read_text()))

    def infer(self, audio):
        hz = self.model.hz
        raw = check_points(self.model(audio), len(audio), hz)
        points = self.mapping(raw)
        mask = activity(audio, len(points), hz)
        points = points * mask + self.mapping.neutral * (1 - mask)
        if not np.isfinite(points).all() or points.min() < 0 or points.max() > 1:
            raise ValueError("Invalid mapping")
        result = []
        for index, row in enumerate(points.round(5).tolist()):
            ms = round(index * 1000 / hz)
            if ms > len(audio) / 16:
                break
            result.append(
                {
                    "timestampMs": ms,
                    **{
                        key: {"x": row[2 * i], "y": row[2 * i + 1]}
                        for i, key in enumerate(CHANNELS)
                    },
                }
            )
        return result
