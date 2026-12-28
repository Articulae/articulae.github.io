"""Experimental acoustic inversion. The arrays are model features, never mm."""

import pickletools
from functools import lru_cache
from pathlib import Path

import numpy as np
import torch
from scipy import fft, ndimage, signal
from torch import nn

from .models import verify

SAMPLE_RATE = 16000


@lru_cache(1)
def mel_filters():
    # 128 triangular filters with Slaney's linear-to-log frequency scale.
    border = 1000
    step = np.log(6.4) / 27
    mel = np.linspace(0, 15 + np.log(8) / step, 130)
    hz = np.where(mel < 15, mel * border / 15, border * np.exp(step * (mel - 15)))
    f = np.fft.rfftfreq(400, 1 / SAMPLE_RATE)[:, None]
    rising = (f - hz[:-2]) / (hz[1:-1] - hz[:-2])
    falling = (hz[2:] - f) / (hz[2:] - hz[1:-1])
    return np.maximum(0, np.minimum(rising, falling)) * 2 / (hz[2:] - hz[:-2])


def difference(x):
    # Match the zero-based numerator in the training preprocessing.
    stacked = np.pad(x, ((5, 5), (0, 0)), mode="edge")
    diff = sum(
        (k - 1) * (stacked[5 + k : 5 + k + len(x)] - stacked[5 - k : 5 - k + len(x)])
        for k in range(1, 6)
    )
    return diff / 110.0


def features(audio):
    """400 samples, 160 hop, 13 cepstra + two derivatives, +/- 5 neighbours."""
    padded = np.pad(audio.astype(np.float64), 200, mode="reflect")
    windows = np.lib.stride_tricks.sliding_window_view(padded, 400)[::160]
    power = np.square(np.abs(fft.rfft(windows * signal.windows.hann(400, sym=False))))
    db = 10 * np.log10(np.maximum(power @ mel_filters(), 1e-10))
    cepstra = fft.dct(np.maximum(db, db.max() - 80), norm="ortho")[:, :13]
    delta = difference(cepstra)
    stacked = np.column_stack([cepstra, delta, difference(delta)])
    # No per-speaker enrolment or training statistics are distributed with
    # this checkpoint. Standardise within each take before adding context.
    scaled = (stacked - stacked.mean(0)) / np.maximum(1e-5, stacked.std(0))
    data = np.pad(np.clip(scaled, -5, 5), ((5, 5), (0, 0)))
    return np.column_stack([data[i : i + len(stacked)] for i in range(11)])


class CorpusModel(nn.Module):
    name = "corpus"
    hz = 100

    def __init__(self, path: Path):
        super().__init__()
        self.first_layer = nn.Linear(429, 300)
        self.second_layer = nn.Linear(300, 300)
        self.lstm_layer = nn.LSTM(300, 300, bidirectional=True)
        self.lstm_layer_2 = nn.LSTM(600, 300, bidirectional=True)
        self.readout_layer = nn.Linear(600, 18)
        self.double()
        state = torch.load(path / "corpus_dependent.pt", weights_only=True, map_location="cpu")
        self.load_state_dict({k: state[k] for k in self.state_dict()}, strict=True)
        self.kernel = state["lowpass.weight"].numpy().reshape(51)
        self.eval()

    @torch.inference_mode()
    def forward(self, audio):
        # Retain the released evaluation code's [1, frames, 429] layout
        # and sequence-first LSTMs. Temporal context comes from the stacked
        # observations and filter. Do not silently reinterpret the weights.
        x = torch.from_numpy(features(audio))[None]
        x = torch.relu(self.second_layer(torch.relu(self.first_layer(x))))
        x = torch.relu(self.lstm_layer(x)[0])
        x = torch.relu(self.lstm_layer_2(x)[0])
        raw = self.readout_layer(x)[0].numpy()[:, [0, 1, 4, 5, 2, 3, 8, 9, 10, 11, 6, 7]]
        return ndimage.convolve1d(raw, self.kernel, axis=0, mode="reflect")


def read_head(file: Path):
    # The exact release is SHA-checked by verify(). Extract only little-endian
    # array literals, without executing a pickle or needing scikit-learn.
    arrays = {
        len(data): data
        for _, data, _ in pickletools.genops(file.read_bytes())
        if isinstance(data, bytes)
    }
    weight = np.frombuffer(arrays[12 * 1024 * 8], "<f8").reshape(12, 1024)
    bias = np.frombuffer(arrays[12 * 8], "<f8")
    return weight.T.copy(), bias.copy()


class SparcModel:
    """SPARC feature-extraction head only. No speaker identification or decoder."""

    name = "sparc"
    hz = 50

    def __init__(self, path: Path):
        from transformers import WavLMModel

        self.weight, self.bias = read_head(path / "wavlm_large-9_cut-10_mngu_linear.pkl")
        self.model = WavLMModel.from_pretrained(str(path), local_files_only=True, weights_only=True)
        self.model.encoder.layers = self.model.encoder.layers[:10]
        self.model.eval()
        self.lowpass = signal.butter(5, 10, fs=self.hz, output="sos")

    @torch.inference_mode()
    def __call__(self, audio):
        x = (audio - audio.mean()) / max(float(audio.std()), 1e-6)
        x = torch.from_numpy(x.astype(np.float32))[None]
        # One unpadded sequence. No key padding mask is needed.
        output = self.model(x, output_hidden_states=True)
        features = output.hidden_states[9][0].numpy()
        # A linear map and per-channel lowpass commute apart from round-off.
        points = features @ self.weight + self.bias
        points = signal.sosfiltfilt(self.lowpass, points, axis=0, padlen=min(18, len(points) - 1))
        # Dorsum, body, tip, incisor, upper lip, lower lip -> rig order.
        return points[:, [4, 5, 2, 3, 0, 1, 8, 9, 10, 11, 6, 7]]


def load(provider: str):
    path = verify(provider)
    torch.set_num_threads(max(1, min(torch.get_num_threads(), 3)))
    return {"corpus": CorpusModel, "sparc": SparcModel}[provider](path)
