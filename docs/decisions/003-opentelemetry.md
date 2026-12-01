# 003: OpenTelemetry for tracing, Jaeger locally

**Decision.** Instrument FastAPI and psycopg with OpenTelemetry and wrap every agent step in a span. Export over OTLP; Jaeger runs locally in Docker Compose.

**Why.** OTLP is vendor neutral, so the same code ships traces to Jaeger, Grafana Tempo, New Relic, Datadog or Langfuse by changing one endpoint. Seeing SQL spans nested under the agent that issued them answers "which agent is slow and why" without adding logs.

**Trade-off.** Telemetry is off unless `OTEL_EXPORTER_OTLP_ENDPOINT` is set, so tests and the default setup have zero overhead and no extra service.
