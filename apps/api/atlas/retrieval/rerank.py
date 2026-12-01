"""Optional cross-encoder reranking.

Hybrid search finds candidates fast; a cross-encoder reads query and chunk
together and re-scores the top N. Runs locally (ONNX via fastembed), so it is
free. Install with: uv sync --extra rerank
"""
import os
from functools import lru_cache

MODEL = os.getenv("ATLAS_RERANK_MODEL", "Xenova/ms-marco-MiniLM-L-6-v2")


def available() -> bool:
    try:
        import fastembed  # noqa: F401
    except ImportError:
        return False
    return True


@lru_cache(maxsize=1)
def _model():
    from fastembed.rerank.cross_encoder import TextCrossEncoder

    return TextCrossEncoder(model_name=MODEL)


def rerank(query: str, rows: list[dict], k: int) -> list[dict]:
    if not rows:
        return rows
    scores = list(_model().rerank(query, [f"{r['title']}. {r['text']}" for r in rows]))
    ranked = sorted(zip(scores, rows), key=lambda x: x[0], reverse=True)
    return [{**r, "rerank_score": round(float(s), 3)} for s, r in ranked[:k]]
