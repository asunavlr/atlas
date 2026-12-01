"""Hybrid retrieval: vector (pgvector) + keyword (Postgres full-text), fused with Reciprocal Rank Fusion."""
from atlas.providers.embeddings import embed
from atlas.providers.llm import get_llm

RRF_K = 60


def _filters(kinds, since, until):
    sql, params = [], []
    if kinds:
        sql.append("d.kind = ANY(%s)")
        params.append(list(kinds))
    if since:
        sql.append("d.source_date >= %s")
        params.append(since)
    if until:
        sql.append("d.source_date <= %s")
        params.append(until)
    return (" AND " + " AND ".join(sql)) if sql else "", params


def vector_search(conn, query, k=20, kinds=None, since=None, until=None):
    where, params = _filters(kinds, since, until)
    return conn.execute(
        f"""SELECT c.id, c.doc_id, d.kind, d.title, d.source_date, c.text
            FROM chunks c JOIN documents d ON d.id = c.doc_id
            WHERE true {where}
            ORDER BY c.embedding <=> %s LIMIT %s""",
        [*params, embed(query), k]).fetchall()


def keyword_search(conn, query, k=20, kinds=None, since=None, until=None):
    where, params = _filters(kinds, since, until)
    # OR the terms so one missing word doesn't zero out a good match
    terms = " OR ".join(w for w in query.split() if w.isalnum())
    return conn.execute(
        f"""SELECT c.id, c.doc_id, d.kind, d.title, d.source_date, c.text
            FROM chunks c JOIN documents d ON d.id = c.doc_id
            WHERE c.tsv @@ websearch_to_tsquery('english', %s) {where}
            ORDER BY ts_rank_cd(c.tsv, websearch_to_tsquery('english', %s)) DESC LIMIT %s""",
        [terms, *params, terms, k]).fetchall()


def hybrid_search(conn, query, k=8, kinds=None, since=None, until=None, rewrite=True, rerank=False, candidates=30):
    q = get_llm().complete("rewrite", query).text if rewrite else query
    scores, rows = {}, {}
    for ranked in (vector_search(conn, q, 30, kinds, since, until), keyword_search(conn, q, 30, kinds, since, until)):
        for rank, r in enumerate(ranked):
            scores[r["id"]] = scores.get(r["id"], 0) + 1 / (RRF_K + rank + 1)
            rows[r["id"]] = r
    best = sorted(scores, key=scores.get, reverse=True)[: candidates if rerank else k]
    out = [{**rows[i], "score": round(scores[i], 4)} for i in best]
    if rerank:
        from atlas.retrieval.rerank import rerank as cross_encode

        out = cross_encode(query, out, k)  # rerank on the user's words, not the expanded query
    return out


def search(conn, query, mode="hybrid", k=8, **f):
    if mode == "vector":
        return vector_search(conn, query, k, **f)
    if mode == "keyword":
        return keyword_search(conn, query, k, **f)
    return hybrid_search(conn, query, k, **f)
