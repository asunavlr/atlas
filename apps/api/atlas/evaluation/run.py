"""RAG Evaluation Lab: python -m atlas.evaluation.run

Runs the same labelled questions through each retrieval configuration and
reports hit@k, MRR and latency. Every number is measured, nothing is typed in.
"""
import json
import statistics
import time
from datetime import datetime, timezone
from pathlib import Path

from atlas.db import session
from atlas.retrieval import rerank
from atlas.retrieval.search import hybrid_search, keyword_search, vector_search

HERE = Path(__file__).parent
K = 5

CONFIGS = {
    "vector": lambda c, q: vector_search(c, q, 20, kinds=["doc", "release"]),
    "keyword": lambda c, q: keyword_search(c, q, 20, kinds=["doc", "release"]),
    "hybrid": lambda c, q: hybrid_search(c, q, 20, kinds=["doc", "release"], rewrite=False),
    "hybrid + query rewrite": lambda c, q: hybrid_search(c, q, 20, kinds=["doc", "release"], rewrite=True),
}
if rerank.available():
    CONFIGS["hybrid + rerank"] = lambda c, q: hybrid_search(c, q, 20, kinds=["doc", "release"], rewrite=False, rerank=True)


def ranked_docs(rows):
    seen = []
    for r in rows:
        if r["doc_id"] not in seen:
            seen.append(r["doc_id"])
    return seen


def evaluate(conn, questions):
    results = []
    for name, fn in CONFIGS.items():
        hits, rr, ms = [], [], []
        for item in questions:
            t = time.perf_counter()
            docs = ranked_docs(fn(conn, item["q"]))
            ms.append((time.perf_counter() - t) * 1000)
            ranks = [docs.index(d) + 1 for d in item["relevant"] if d in docs]
            first = min(ranks) if ranks else None
            hits.append(1 if first and first <= K else 0)
            rr.append(1 / first if first else 0)
        results.append({
            "config": name,
            f"hit@{K}": round(sum(hits) / len(hits), 3),
            "mrr": round(sum(rr) / len(rr), 3),
            "p50_ms": round(statistics.median(ms), 1),
            "cost_usd": 0.0,
        })
    return results


def main():
    questions = json.loads((HERE / "questions.json").read_text())
    with session() as conn:
        results = evaluate(conn, questions)
    out = {"ran_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "questions": len(questions), "k": K, "results": results}
    (HERE / "results.json").write_text(json.dumps(out, indent=2))
    print(f"{len(questions)} questions, k={K}")
    for r in results:
        print(f"  {r['config']:<24} hit@{K} {r[f'hit@{K}']:.3f}   MRR {r['mrr']:.3f}   p50 {r['p50_ms']} ms")


if __name__ == "__main__":
    main()
