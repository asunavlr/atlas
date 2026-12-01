import json
from datetime import date
from pathlib import Path

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from pydantic import BaseModel, Field

from atlas import metrics
from atlas.agents.graph import investigate
from atlas.analytics.sql import TEMPLATES, UnsafeSQL, run
from atlas.config import LLM_PROVIDER
from atlas.db import session
from atlas.retrieval.rerank import available as rerank_available
from atlas.retrieval.search import search
from atlas.telemetry import setup as setup_telemetry

app = FastAPI(title="ATLAS", version="0.1.0", description="Multi-agent investigation platform over company data.")
setup_telemetry(app)
app.middleware("http")(metrics.http_middleware)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["*"], allow_headers=["*"])


class Ask(BaseModel):
    question: str = Field(min_length=5, max_length=500)


class SQLRequest(BaseModel):
    sql: str = Field(max_length=4000)


@app.get("/health")
def health():
    with session() as c:
        n = c.execute("SELECT count(*) AS n FROM chunks").fetchone()["n"]
    return {"ok": True, "llm": LLM_PROVIDER, "chunks": n}


@app.post("/investigate")
def post_investigate(body: Ask):
    with session() as c:
        try:
            out = investigate(c, body.question)
        except Exception:
            metrics.INVESTIGATIONS.labels("error").inc()
            raise
    metrics.INVESTIGATIONS.labels("ok").inc()
    for cause in out["report"]["causes"]:
        metrics.CAUSES.labels(str(cause["supported"]).lower()).inc()
    return out


@app.get("/search")
def get_search(q: str, mode: str = "hybrid", k: int = 8, kind: str | None = None, since: date | None = None, rerank: bool = False):
    if mode not in ("hybrid", "vector", "keyword"):
        raise HTTPException(400, "mode must be hybrid, vector or keyword")
    filters = {"kinds": [kind] if kind else None, "since": since}
    if rerank:
        if mode != "hybrid":
            raise HTTPException(400, "rerank works with mode=hybrid")
        if not rerank_available():
            raise HTTPException(501, "install the reranker: uv sync --extra rerank")
        filters["rerank"] = True
    with session() as c:
        return search(c, q, mode, min(k, 50), **filters)


@app.post("/sql")
def post_sql(body: SQLRequest):
    """Runs a query through the same guardrails the analyst agent uses."""
    with session() as c:
        try:
            safe, rows = run(c, body.sql)
        except UnsafeSQL as e:
            metrics.SQL_REJECTED.inc()
            raise HTTPException(400, f"rejected: {e}")
    return {"sql": safe, "rows": rows}


@app.get("/sql/templates")
def sql_templates():
    return TEMPLATES


@app.get("/traces")
def traces(limit: int = 20):
    with session() as c:
        return c.execute("SELECT id, created_at, question FROM traces ORDER BY created_at DESC LIMIT %s", (limit,)).fetchall()


@app.get("/traces/{trace_id}")
def trace(trace_id: str):
    with session() as c:
        row = c.execute("SELECT * FROM traces WHERE id=%s", (trace_id,)).fetchone()
        if not row:
            raise HTTPException(404)
        row["actions"] = c.execute("SELECT id, payload, status FROM actions WHERE trace_id=%s ORDER BY id", (trace_id,)).fetchall()
    return row


@app.post("/actions/{action_id}/{decision}")
def decide(action_id: int, decision: str):
    """Human in the loop: nothing runs until a person approves it."""
    if decision not in ("approve", "reject"):
        raise HTTPException(400, "decision must be approve or reject")
    status = "approved" if decision == "approve" else "rejected"
    with session() as c:
        row = c.execute(
            "UPDATE actions SET status=%s, decided_at=now() WHERE id=%s AND status='pending' RETURNING id, payload, status",
            (status, action_id)).fetchone()
    if not row:
        raise HTTPException(409, "action not found or already decided")
    metrics.ACTIONS.labels(decision).inc()
    # The approved action is a mock: it records the task instead of calling Jira or Linear.
    return row


@app.get("/evals")
def evals():
    p = Path(__file__).parent / "evaluation" / "results.json"
    if not p.exists():
        raise HTTPException(404, "run: python -m atlas.evaluation.run")
    return json.loads(p.read_text())


@app.get("/metrics", include_in_schema=False)
def prometheus_metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
