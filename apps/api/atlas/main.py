import inspect
import json
import os
from datetime import date
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from pydantic import BaseModel, Field

from atlas import metrics
from atlas.agents import graph as agent_graph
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
ORIGINS = os.getenv("ATLAS_CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["*"], allow_headers=["*"])


class Ask(BaseModel):
    question: str = Field(min_length=5, max_length=500)


class SQLRequest(BaseModel):
    sql: str = Field(max_length=4000)


@app.get("/health")
def health():
    """Database reachable, which LLM provider is active, how many chunks are indexed."""
    with session() as c:
        n = c.execute("SELECT count(*) AS n FROM chunks").fetchone()["n"]
    return {"ok": True, "llm": LLM_PROVIDER, "chunks": n}


@app.post("/investigate")
def post_investigate(body: Ask):
    """Runs the full six-agent investigation and returns the report, trace and pending actions."""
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
    """Retrieval only: hybrid, vector or keyword search, with optional reranking."""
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
    """The vetted SQL the mock text-to-SQL chooses from."""
    return TEMPLATES


@app.get("/traces")
def traces(limit: int = 20):
    """Recent investigations."""
    with session() as c:
        return c.execute("SELECT id, created_at, question FROM traces ORDER BY created_at DESC LIMIT %s", (limit,)).fetchall()


@app.get("/traces/{trace_id}")
def trace(trace_id: str):
    """One stored investigation: steps, report and actions."""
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
    """Latest retrieval evaluation results."""
    p = Path(__file__).parent / "evaluation" / "results.json"
    if not p.exists():
        raise HTTPException(404, "run: python -m atlas.evaluation.run")
    return json.loads(p.read_text())


@app.get("/metrics", include_in_schema=False)
def prometheus_metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.get("/stats")
def stats():
    """Live numbers for the in-app observability panel, computed from stored traces."""
    with session() as c:
        rows = c.execute("SELECT created_at, steps FROM traces ORDER BY created_at DESC LIMIT 300").fetchall()
        decided = {r["status"]: r["n"] for r in c.execute("SELECT status, count(*) AS n FROM actions GROUP BY status").fetchall()}
        total = c.execute("SELECT count(*) AS n FROM traces").fetchone()["n"]
    runs = [sum(s["ms"] for s in r["steps"]) for r in rows]
    per_agent: dict[str, list[float]] = {}
    tokens = 0
    for r in rows:
        for s in r["steps"]:
            per_agent.setdefault(s["agent"], []).append(s["ms"])
            tokens += s["input_tokens"] + s["output_tokens"]
    srt = sorted(runs)
    q = lambda p: round(srt[min(len(srt) - 1, int(p * len(srt)))], 1) if srt else 0
    return {
        "investigations": total,
        "p50_ms": q(0.5),
        "p95_ms": q(0.95),
        "tokens": tokens,
        "cost_usd": 0.0,
        "sql_blocked": int(metrics.SQL_REJECTED._value.get()),
        "actions": decided,
        "agents": {a: round(sum(v) / len(v), 2) for a, v in per_agent.items()},
        "recent_ms": [round(x, 1) for x in reversed(runs[:40])],
    }


@app.get("/graph")
def graph_definition():
    """The compiled LangGraph (nodes and edges as LangGraph reports them) and the code behind each node."""
    g = agent_graph.GRAPH.get_graph()
    fns = {"supervisor": agent_graph.supervisor, "analyst": agent_graph.analyst, "researcher": agent_graph.researcher,
           "investigator": agent_graph.investigator, "verifier": agent_graph.verifier, "reporter": agent_graph.reporter}
    return {
        "nodes": [{"id": n, "source": inspect.getsource(fns[n]) if n in fns else None} for n in g.nodes],
        "edges": [{"source": e.source, "target": e.target, "conditional": e.conditional} for e in g.edges],
        "build": inspect.getsource(agent_graph.build_graph) + "\n\n" + inspect.getsource(agent_graph._after_supervisor),
        "mermaid": g.draw_mermaid(),
    }


JAEGER_URL = os.getenv("JAEGER_URL", "http://localhost:16686")
SPAN_ATTRS = ("atlas.detail", "db.statement", "http.route", "http.status_code", "llm.input_tokens", "llm.output_tokens", "llm.cost_usd")


@app.get("/traces/{trace_id}/spans")
def trace_spans(trace_id: str):
    """The OpenTelemetry spans for one investigation, read back from Jaeger."""
    try:
        r = httpx.get(f"{JAEGER_URL}/api/traces", timeout=5, params={
            "service": "atlas-api", "tags": json.dumps({"atlas.trace_id": trace_id}), "limit": 1})
        r.raise_for_status()
        data = r.json()["data"]
    except (httpx.HTTPError, KeyError):
        raise HTTPException(503, "Jaeger is not reachable. Start it with: docker compose up -d jaeger")
    if not data:
        raise HTTPException(404, "No spans for this trace. Was the API started with OTEL_EXPORTER_OTLP_ENDPOINT?")
    spans = data[0]["spans"]
    t0 = min(s["startTime"] for s in spans)
    out = []
    for s in spans:
        tags = {t["key"]: t["value"] for t in s["tags"] if t["key"] in SPAN_ATTRS}
        parent = next((ref["spanID"] for ref in s["references"] if ref["refType"] == "CHILD_OF"), None)
        out.append({"id": s["spanID"], "parent": parent, "name": s["operationName"], "start_us": s["startTime"] - t0,
                    "duration_us": s["duration"], "attributes": tags})
    out.sort(key=lambda x: x["start_us"])
    return {"otel_trace_id": data[0]["traceID"], "spans": out}
