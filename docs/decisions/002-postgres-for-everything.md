# 002: Postgres for vectors, keyword search and business data

**Decision.** One Postgres instance with pgvector holds business tables, chunks, embeddings, the full-text index, traces and actions.

**Why.** Fewer moving parts, one backup, and filters (date, document kind, later tenant) can be applied in the same query as the vector search. Hybrid search is a single round trip per method.

**Trade-off.** `ts_rank_cd` is not true BM25. ParadeDB `pg_search` is on the roadmap and will be compared in the eval lab before switching.
