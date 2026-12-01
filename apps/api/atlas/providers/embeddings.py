"""Free, deterministic embeddings.

Hashes words, word pairs and character trigrams into a fixed vector (the "hashing
trick"). No model download and no API bill. Swapping in a real embedding model
only means implementing `embed` again; the rest of the pipeline does not change.
"""
import hashlib
import re

import numpy as np

from atlas.config import EMBED_DIM

_TOKEN = re.compile(r"[a-z0-9]+")
_STOP = set("a an the and or of to in on for is are was were it this that with be as at by from we our you your i my me not".split())


def _features(text: str):
    toks = [t for t in _TOKEN.findall(text.lower()) if t not in _STOP]
    for t in toks:
        yield t, 1.0
        w = f"#{t}#"
        for i in range(len(w) - 2):
            yield "c:" + w[i : i + 3], 0.25
    for a, b in zip(toks, toks[1:]):
        yield f"{a}_{b}", 0.6


def embed(text: str) -> np.ndarray:
    v = np.zeros(EMBED_DIM, dtype=np.float32)
    for feat, weight in _features(text):
        h = int.from_bytes(hashlib.blake2b(feat.encode(), digest_size=8).digest(), "little")
        v[h % EMBED_DIM] += weight if (h >> 63) & 1 else -weight
    n = np.linalg.norm(v)
    return v / n if n else v
