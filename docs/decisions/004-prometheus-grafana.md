# 004: Prometheus metrics next to OpenTelemetry traces

**Decision.** Traces (OpenTelemetry) answer "what happened in this request". Metrics (Prometheus) answer "how is the system doing over time". ATLAS has both: `/metrics` on the API, Prometheus scraping every 5s, Grafana provisioned from files in `infrastructure/grafana`.

**Why.** Aggregates such as p95 latency per agent, verifier rejection rate or blocked SQL attempts are cheap as counters and histograms, and expensive to compute from traces. The dashboard is code, so it is reviewed and versioned like everything else.

**Choices.** Routes are labelled with their template (`/traces/{trace_id}`), not the raw path, to keep label cardinality bounded. Grafana runs with anonymous viewer access because it is a local demo; a deployed version would use SSO.
