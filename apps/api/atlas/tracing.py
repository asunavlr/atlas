"""Minimal tracer: records every agent step with latency, tokens and cost.

Same shape as a Langfuse/OpenTelemetry span, kept in Postgres so it runs offline.
"""
import time
import uuid
from contextlib import contextmanager

from opentelemetry.trace import Status, StatusCode

from atlas.metrics import record_step
from atlas.telemetry import tracer


class Trace:
    def __init__(self, question):
        self.id = uuid.uuid4().hex[:12]
        self.question = question
        self.steps = []

    @contextmanager
    def span(self, agent, detail=""):
        step = {"agent": agent, "detail": detail, "input_tokens": 0, "output_tokens": 0, "cost_usd": 0.0}
        t = time.perf_counter()
        with tracer.start_as_current_span(f"agent.{agent}") as otel:
            otel.set_attribute("atlas.trace_id", self.id)
            try:
                yield step
                step["status"] = "ok"
            except Exception as e:
                step["status"] = f"error: {e}"
                otel.set_status(Status(StatusCode.ERROR, str(e)))
                raise
            finally:
                step["ms"] = round((time.perf_counter() - t) * 1000, 1)
                self.steps.append(step)
                record_step(step)
                otel.set_attribute("atlas.detail", step["detail"])
                for k in ("input_tokens", "output_tokens", "cost_usd"):
                    otel.set_attribute(f"llm.{k}", step[k])

    def totals(self):
        return {
            "ms": round(sum(s["ms"] for s in self.steps), 1),
            "input_tokens": sum(s["input_tokens"] for s in self.steps),
            "output_tokens": sum(s["output_tokens"] for s in self.steps),
            "cost_usd": round(sum(s["cost_usd"] for s in self.steps), 6),
        }
