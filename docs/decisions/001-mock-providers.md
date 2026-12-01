# 001: Mock LLM and embeddings by default

**Decision.** Every model call goes through `providers/`. The default implementations are deterministic and free.

**Why.** The project must run for anyone who clones it, with no API key and no bill, and tests must give the same result every run. Agent logic, SQL guardrails, retrieval and evaluation are the parts worth reviewing, and none of them depend on which model is plugged in.

**Trade-off.** Mock outputs are template-based, so the report prose is plain and SQL comes from vetted templates. A real model is one environment variable away (`ATLAS_LLM=anthropic`), and its output still passes through the same validator and verifier.
