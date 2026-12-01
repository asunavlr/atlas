"""Prometheus metrics, scraped from GET /metrics."""
import time

from prometheus_client import Counter, Histogram

HTTP_LATENCY = Histogram("atlas_http_request_seconds", "HTTP request latency", ["method", "route", "status"])
AGENT_LATENCY = Histogram("atlas_agent_step_seconds", "Latency of one agent step", ["agent"],
                          buckets=(0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10))
INVESTIGATIONS = Counter("atlas_investigations_total", "Investigations run", ["status"])
LLM_TOKENS = Counter("atlas_llm_tokens_total", "LLM tokens", ["agent", "direction"])
LLM_COST = Counter("atlas_llm_cost_usd_total", "LLM cost in USD", ["agent"])
CAUSES = Counter("atlas_causes_total", "Causes checked by the verifier", ["supported"])
SQL_REJECTED = Counter("atlas_sql_rejected_total", "Queries blocked by the SQL guardrails")
ACTIONS = Counter("atlas_actions_decided_total", "Human decisions on proposed actions", ["decision"])


def record_step(step: dict):
    AGENT_LATENCY.labels(step["agent"]).observe(step["ms"] / 1000)
    LLM_TOKENS.labels(step["agent"], "input").inc(step["input_tokens"])
    LLM_TOKENS.labels(step["agent"], "output").inc(step["output_tokens"])
    LLM_COST.labels(step["agent"]).inc(step["cost_usd"])


async def http_middleware(request, call_next):
    t = time.perf_counter()
    response = await call_next(request)
    route = request.scope.get("route")
    path = route.path if route else "unmatched"  # template path, so /traces/{trace_id} is one series
    if path != "/metrics":
        HTTP_LATENCY.labels(request.method, path, response.status_code).observe(time.perf_counter() - t)
    return response
