"""Fit a per-model display mapping from bundled synthetic speech, off-line."""

import argparse
import io
import json
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

from .acoustics import SAMPLE_RATE, load
from .models import ROOT, SOURCES
from .trajectory import Calibration, activity, check_points, fit


def calibrate(provider, data, dest):
    dataset = json.loads(Path(data).read_text())
    pack = (ROOT.parents[1] / "apps/web/public/audio/english.pack").read_bytes()
    model = load(provider)
    train, holdout = [], []
    for n, item in enumerate(dataset["examples"]):
        start = item["offset"]
        pcm, rate = sf.read(io.BytesIO(pack[start : start + item["bytes"]]), dtype="float32")
        audio = resample_poly(pcm, SAMPLE_RATE, rate)
        points = check_points(model(audio), len(audio), model.hz)
        labels = np.asarray(item["labels"])[:: 100 // model.hz]
        length = min(len(points), len(labels))
        valid = activity(audio, len(points), model.hz)[:length, 0] > 0.5
        rows = np.column_stack([points[:length], labels[:length]])[valid]
        (holdout if item["holdout"] else train).append(rows)
        if n % 25 == 0:
            print(n + 1, "/", len(dataset["examples"]), flush=True)
    x, y = np.split(np.concatenate(train), 2, axis=1)
    result = fit(provider, x, y, dataset["rest"])
    mapping = Calibration(provider, result)
    test, goal = np.split(np.concatenate(holdout), 2, axis=1)
    predicted = mapping(test)
    # Internal diagnostic only. Synthetic labels are not EMA ground truth.
    baseline = np.mean((goal - y.mean(0)) ** 2)
    loss = np.mean((goal - predicted) ** 2)
    print(f"Held-out synthetic pose MSE {loss:.6f} vs constant {baseline:.6f}")
    if not (np.isfinite(predicted).all() and loss < baseline):
        raise ValueError("No improvement over constant pose")
    dest.write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("provider", choices=list(SOURCES))
    parser.add_argument("pairs")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    calibrate(
        args.provider, args.pairs, args.output or ROOT / "calibration" / f"{args.provider}.json"
    )
