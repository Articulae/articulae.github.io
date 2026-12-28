"""Explicit installation only. Neither the API nor imports access model hosts."""

import argparse
import hashlib
import os
import tempfile
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
CORPUS = "leenag/corpus_dependent/resolve/31392b38ec86bac29d45c945ac0a37ea60123dcf"
SPARC = "cheoljun95/Speech-Articulatory-Coding/resolve/2e6a07d4b35022d4366a2896a6293fe16aaed78a"
WAVLM = "microsoft/wavlm-large/resolve/c1423ed94bb01d80a3f5ce5bc39f6026a0f4828c"
SOURCES = {
    "corpus": [
        (
            CORPUS,
            "corpus_dependent.pt",
            "e5faa19c9a69fbcf42b5b6eb81eca69171e944ee39497b4c8441accb3aab90cb",
            30769468,
        ),
    ],
    "sparc": [
        (
            SPARC,
            "wavlm_large-9_cut-10_mngu_linear.pkl",
            "5c71fadf7af0a9555c67fae3d59382a70d39da56c501675bc7273aa1c9e27cb8",
            107041,
        ),
        (
            WAVLM,
            "config.json",
            "a3d8fe831aaf63d725b54a8ac36f3549cd4365c5086774b2c89cabbc6f9e129d",
            2222,
        ),
        (
            WAVLM,
            "pytorch_model.bin",
            "fdee460e529396ddb2f8c8e8ce0ad74cfb747b726bc6f612e666c7c1e1963c9d",
            1261990257,
        ),
    ],
}


def model_dir(provider: str) -> Path:
    if provider not in SOURCES:
        raise ValueError("Unknown model")
    return Path(os.environ.get("AAI_MODELS", ROOT / "models")) / provider


def matches(path: Path, expected: str, size: int) -> bool:
    if not path.is_file() or path.stat().st_size != size:
        return False
    with path.open("rb") as src:
        return hashlib.file_digest(src, "sha256").hexdigest() == expected


def verify(provider: str) -> Path:
    directory = model_dir(provider)
    for _, name, sha, size in SOURCES[provider]:
        if not matches(directory / name, sha, size):
            raise ValueError(f"Missing or incorrect file {name}")
    return directory


def download(provider: str):
    directory = model_dir(provider)
    directory.mkdir(parents=True, exist_ok=True)
    for base, name, sha, size in SOURCES[provider]:
        dest = directory / name
        if matches(dest, sha, size):
            continue
        print(f"Fetching {name} ({size / 1e6:.1f} MB)", flush=True)
        with tempfile.TemporaryDirectory(dir=directory) as staging:
            tmp = Path(staging) / name
            with (
                urlopen(f"https://huggingface.co/{base}/{name}", timeout=120) as response,
                tmp.open("wb") as sink,
            ):
                while chunk := response.read(1024 * 1024):
                    if sink.tell() + len(chunk) > size:
                        raise ValueError("Model too large")
                    sink.write(chunk)
            if not matches(tmp, sha, size):
                raise ValueError(f"Invalid {name} checksum")
            tmp.replace(dest)
    print("Verified all model files")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(
        description="Fetch weights for private evaluation. Review docs/ai-providers.md before installation."
    )
    cli.add_argument("provider", choices=list(SOURCES))
    download(cli.parse_args().provider)
