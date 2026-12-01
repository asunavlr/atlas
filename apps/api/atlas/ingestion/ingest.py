"""Loads the dataset into Postgres and indexes every text source for retrieval."""
import re

from atlas.providers.embeddings import embed


def chunk(text: str, max_words: int = 120) -> list[str]:
    """Paragraph-aware chunking: keep paragraphs whole, split only when one is too long."""
    out = []
    for para in [p.strip() for p in text.split("\n\n") if p.strip()]:
        words = para.split()
        for i in range(0, len(words), max_words):
            out.append(" ".join(words[i : i + max_words]))
    return out


def load_tables(conn, data):
    conn.execute("TRUNCATE actions, traces, chunks, documents, feedback, tickets, releases, customers CASCADE")
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO customers VALUES (%(id)s,%(name)s,%(segment)s,%(plan)s,%(region)s,%(uses_mobile)s,%(mrr)s,%(signup_date)s,%(churned_at)s,%(churn_reason)s)",
            data["customers"])
        cur.executemany(
            "INSERT INTO tickets VALUES (%(id)s,%(customer_id)s,%(created_at)s,%(category)s,%(subject)s,%(body)s,%(priority)s,%(first_response_hours)s)",
            data["tickets"])
        cur.executemany("INSERT INTO feedback VALUES (%(id)s,%(customer_id)s,%(created_at)s,%(score)s,%(comment)s)", data["feedback"])
        cur.executemany("INSERT INTO releases VALUES (%s,%s,%s,%s)", data["releases"])


def documents(data):
    for doc_id, title, d, body in data["docs"]:
        yield doc_id, "doc", title, d, body
    for v, d, title, notes in data["releases"]:
        yield f"release-{v}", "release", f"Release {v}: {title}", d, notes
    for t in data["tickets"]:
        yield f"ticket-{t['id']}", "ticket", t["subject"], t["created_at"], f"{t['subject']}. {t['body']}"
    for f in data["feedback"]:
        yield f"feedback-{f['id']}", "feedback", f"Feedback score {f['score']}", f["created_at"], f["comment"]


def index(conn, data):
    with conn.cursor() as cur:
        for doc_id, kind, title, d, body in documents(data):
            cur.execute("INSERT INTO documents VALUES (%s,%s,%s,%s,%s)", (doc_id, kind, title, d, body))
            rows = [(doc_id, i, c, embed(f"{title}. {c}")) for i, c in enumerate(chunk(body))]
            cur.executemany("INSERT INTO chunks (doc_id, ord, text, embedding) VALUES (%s,%s,%s,%s)", rows)
