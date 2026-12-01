# ATLAS

**Multi-agent investigations over company data, with citations, guardrails and measured retrieval quality.**

**[Try the live demo →](https://atlas-kevinmatos.vercel.app)** · runs on Vercel (Next.js + FastAPI) with a free Neon Postgres, $0

Ask a business question. ATLAS routes it to specialised agents that query the database, search internal documents and customer tickets, check every claim against evidence, and return a report with charts, sources and proposed actions that wait for human approval.

Runs fully offline for **$0**: the LLM and the embeddings are deterministic mocks behind a provider interface, so you can swap in a real model with one environment variable.

![Atlas](docs/img/ui-hero.png)

![Six agents, live: every message between agents and data stores](docs/img/ui-agents.png)

## The demo

> *"Why did customer churn increase in Q3? Compare complaints with product releases and recommend three actions."*

The data comes from **Fieldstack**, a fictional B2B SaaS generated with a fixed seed: 1,500 customers, 1,656 support tickets, 284 feedback responses, 5 releases and 10 internal documents. Three causes of churn are hidden in it. The agents are not told what they are.

ATLAS returns:

> Churn rose from 2.6% in Q2 to 5.8% in Q3 2026 (29 to 72 customers, €22,887 MRR lost in Q3). Main causes: mobile sync problems (20 customers, €5,722 MRR); slow support (13 customers, €5,580 MRR); price increase (13 customers, €1,127 MRR).

| Root causes and approvals | Sources for each cause |
|---|---|
| ![](docs/img/ui-findings.png) | ![](docs/img/ui-sources.png) |
| **Evidence charts** | **Try to break the SQL guard** |
| ![](docs/img/ui-evidence.png) | ![](docs/img/ui-guardrail.png) |
| **LangGraph, with each node's code** | **OpenTelemetry trace, read from Jaeger** |
| ![](docs/img/ui-langgraph.png) | ![](docs/img/ui-trace.png) |

Each cause links to the release notes, postmortem, pricing memo and tickets that support it. Generic reasons with no internal evidence, like "switched to a competitor", are flagged as unsupported instead of being reported as causes.

## How it works

```
                  ┌────────────┐
question ───────▶ │ supervisor │  routes the question
                  └─────┬──────┘
                        ▼
                  ┌────────────┐   text-to-SQL, validated with sqlglot,
                  │  analyst   │   run in a READ ONLY transaction
                  └─────┬──────┘
                        ▼
                  ┌────────────┐   hybrid search: pgvector + Postgres full-text,
                  │ researcher │   fused with Reciprocal Rank Fusion
                  └─────┬──────┘
                        ▼
                  ┌──────────────┐
                  │ investigator │ links each churn reason to its evidence
                  └─────┬────────┘
                        ▼
                  ┌────────────┐   a cause needs numbers AND 2+ sources,
                  │  verifier  │   at least one internal doc or release
                  └─────┬──────┘
                        ▼
                  ┌────────────┐   report, charts, citations;
                  │  reporter  │   actions saved as "pending"
                  └────────────┘
                        ▼
                human approves or rejects each action
```

Built with **LangGraph**. Every step is traced with latency, tokens and cost.

### Tracing

With OpenTelemetry on, one investigation is one trace: the HTTP request, each agent, and every SQL query underneath it.

![One /investigate request in Jaeger: 72 spans across 6 agents](docs/img/jaeger-trace.png)

### Metrics

The API exposes Prometheus metrics at `/metrics`: request latency by route, latency per agent, tokens and cost per agent, causes supported vs rejected by the verifier, SQL queries blocked by the guardrails, and human approvals. Grafana loads the dashboard automatically.

![Grafana dashboard after a few minutes of load](docs/img/grafana.png)

## What's in it today

| Area | Implementation |
|---|---|
| Agents | LangGraph state graph, 6 nodes, conditional routing |
| Retrieval | pgvector (HNSW, cosine) + Postgres full-text, RRF fusion, metadata filters (kind, date), query rewriting, optional cross-encoder reranking (fastembed, local) |
| Text-to-SQL | sqlglot AST validation: single SELECT, table allowlist, no DML/DDL, automatic LIMIT; READ ONLY transaction, 3s timeout |
| Grounding | Verifier rejects causes without numeric and documentary support |
| Human in the loop | Proposed actions stored as `pending`, approved or rejected via API/UI |
| Metrics | Prometheus (`/metrics`) + provisioned Grafana dashboard: latency p50/p95 per route and per agent, tokens, cost, verifier outcomes, blocked SQL, approvals |
| Observability | OpenTelemetry: one trace per request, HTTP -> agent spans -> SQL spans, tokens and cost as span attributes, exported to Jaeger. Per-step trace also stored in Postgres for the UI |
| Evaluation | 30 labelled questions, 4 retrieval configs, hit@5 / MRR / latency |
| Providers | `LLM` interface: `MockLLM` (default), `AnthropicLLM` (opt-in) |
| API | FastAPI + Pydantic |
| UI | Next.js 15, React 19, Tailwind 4, Motion, Lenis, Recharts. One page: live agent graph with the messages agents pass, cited findings, scroll-animated evidence charts, in-app observability (span waterfall, latency, per-agent time), an interactive SQL guardrail, the eval lab, and an under-the-hood section with the compiled LangGraph and its code, the OpenTelemetry trace tree from Jaeger, and a live API explorer built from the OpenAPI spec |
| Infra | Docker Compose, GitHub Actions (tests + retrieval quality gate) |

## Eval lab results

Measured on the 30 questions in `apps/api/atlas/evaluation/questions.json`. Regenerate with `uv run python -m atlas.evaluation.run`.

| Config | hit@5 | MRR | p50 latency |
|---|---|---|---|
| vector | 0.967 | 0.853 | 0.9 ms |
| keyword | 0.967 | 0.861 | 0.8 ms |
| **hybrid** | **1.000** | **0.892** | 1.8 ms |
| hybrid + query rewrite | 1.000 | 0.834 | 1.7 ms |
| **hybrid + rerank** | **1.000** | **0.983** | 64.0 ms |

Hybrid search beats either method alone. A local cross-encoder reranker (`ms-marco-MiniLM-L-6-v2`, ONNX, free) re-scores the top 30 hybrid results and moves the right document to rank 1 in almost every question, for about 62 ms extra per query. Worth it for the final answer, too slow to run on every candidate set inside an agent loop without care. Synonym-based query rewriting did *not* help ranking here: it raised recall elsewhere but pushed the right document down. So the eval keeps it as a separate config instead of assuming it helps. The corpus is small (15 internal documents), so treat these as a baseline, not a claim about production scale.

## Performance

Measured with `scripts/bench.py` (30 requests after warm-up, mock LLM, local Postgres, MacBook Air):

| Change | p50 | p95 |
|---|---|---|
| New connection per request | 66.3 ms | 73.2 ms |
| Connection pool (psycopg_pool) | 60.7 ms | 65.4 ms |
| Pool, OpenTelemetry off (re-run) | 64.1 ms | 69.9 ms |
| Pool, OpenTelemetry on (72 spans per request) | 70.0 ms | 98.3 ms |

The trace pointed at connection setup, and pooling removed about 6 ms per request (8%). The breakdown afterwards showed the rest: the researcher runs 14 hybrid searches in sequence (36 ms), and keyword search is most of each one. With a real LLM, model calls dominate, so the next win there is running the researcher's searches in parallel.

Tracing costs about 6 ms at p50 and 28 ms at p95, which is why it stays opt-in. Under sustained mixed load (Grafana screenshot) `/investigate` p50 rose to about 165 ms. The load included local reranker calls in the same process, which compete for CPU; that is a hypothesis to confirm, not a measured cause. Running the reranker as its own service is on the roadmap.

## Run it

```bash
docker compose up -d db                 # Postgres 17 + pgvector on :5433

cd apps/api
uv sync                                 # add --extra rerank for the local reranker
uv run python -m atlas.setup            # generate Fieldstack, load, index (~2s)
uv run uvicorn atlas.main:app --reload  # API on :8000, docs at /docs
uv run pytest ../../tests               # 18 tests

cd ../web
npm install && npm run dev              # UI on :3000
```

Observability (optional, free):

```bash
docker compose up -d jaeger prometheus grafana
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 uv run uvicorn atlas.main:app --host 0.0.0.0
```

Traces: http://localhost:16686 · Metrics: http://localhost:9090 · Dashboard: http://localhost:3001

To use a real model instead of the mock: `ATLAS_LLM=anthropic ANTHROPIC_API_KEY=... uvicorn atlas.main:app`.

## API

| Method | Path | |
|---|---|---|
| POST | `/investigate` | Run the full agent workflow |
| GET | `/search?q=&mode=hybrid\|vector\|keyword&rerank=true` | Retrieval only |
| POST | `/sql` | Run SQL through the guardrails |
| POST | `/actions/{id}/approve\|reject` | Human approval |
| GET | `/traces`, `/traces/{id}` | Past investigations |
| GET | `/evals` | Latest eval results |
| GET | `/stats` | Live numbers for the in-app observability panel |
| GET | `/graph` | The compiled LangGraph and the source of each node |
| GET | `/traces/{id}/spans` | OpenTelemetry spans for one run, read back from Jaeger |

## Roadmap

Planned, **not built yet**:

**Retrieval**
- Larger rerankers (bge-reranker-v2-m3, Cohere Rerank) compared against MiniLM
- True BM25 (ParadeDB `pg_search`) in place of `ts_rank`
- Real embedding models (local sentence-transformers, OpenAI, Voyage) compared in the eval lab
- Contextual retrieval: chunk-level context prepended before embedding
- Ingestion of PDF, DOCX, spreadsheets and URLs, with document versioning
- S3-compatible storage (MinIO locally) for raw files

**Agents**
- LLM-written SQL from the schema (today: vetted templates), still through the same validator
- Persistent agent state with LangGraph checkpointers (Postgres) to resume investigations
- LangGraph `interrupt` for approval mid-graph, not only at the end
- Tool calling to real integrations (Jira, Linear, Slack) behind the approval step
- WebSockets or SSE to stream agent steps live to the UI

**Evaluation and observability**
- RAGAS: faithfulness, answer relevancy, context precision
- LLM-as-judge evals and model comparison (Claude, GPT, open models) on cost and quality
- Langfuse for LLM traces and prompt versioning
- Prometheus alerting rules (latency SLO, error rate) and Alertmanager
- Reranker as a separate service so it cannot starve the API of CPU

**Platform**
- Multi-tenancy with Postgres row-level security and tenant-scoped indexes
- RBAC and document-level permissions enforced at retrieval time
- Audit log, API keys and rate limiting (Redis)
- Background ingestion workers (Celery + Redis) with retries
- Terraform deployment
- Managed tracing in the hosted demo (today the serverless deploy shows a recorded Jaeger trace; live traces run locally)

## Repository

```
atlas/
├── apps/
│   ├── api/atlas/
│   │   ├── agents/       # LangGraph workflow
│   │   ├── analytics/    # text-to-SQL + guardrails
│   │   ├── retrieval/    # hybrid search
│   │   ├── ingestion/    # chunking and indexing
│   │   ├── evaluation/   # eval lab
│   │   ├── providers/    # LLM and embedding interfaces
│   │   └── data/         # Fieldstack generator
│   └── web/              # Next.js UI
├── tests/
├── docs/decisions/       # architecture decision records
└── docker-compose.yml
```
