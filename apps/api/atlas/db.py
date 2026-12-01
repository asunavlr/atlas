import atexit
from contextlib import contextmanager

import psycopg
from pgvector.psycopg import register_vector
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from atlas.config import DATABASE_URL, EMBED_DIM

SCHEMA = f"""
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS customers (
  id int PRIMARY KEY, name text, segment text, plan text, region text,
  uses_mobile boolean, mrr numeric, signup_date date, churned_at date, churn_reason text
);
CREATE TABLE IF NOT EXISTS tickets (
  id int PRIMARY KEY, customer_id int REFERENCES customers(id), created_at date,
  category text, subject text, body text, priority text, first_response_hours numeric
);
CREATE TABLE IF NOT EXISTS feedback (
  id int PRIMARY KEY, customer_id int REFERENCES customers(id), created_at date,
  score int, comment text
);
CREATE TABLE IF NOT EXISTS releases (
  version text PRIMARY KEY, released_at date, title text, notes text
);
CREATE TABLE IF NOT EXISTS documents (
  id text PRIMARY KEY, kind text, title text, source_date date, body text
);
CREATE TABLE IF NOT EXISTS chunks (
  id serial PRIMARY KEY,
  doc_id text REFERENCES documents(id) ON DELETE CASCADE,
  ord int, text text,
  embedding vector({EMBED_DIM}),
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', text)) STORED
);
CREATE INDEX IF NOT EXISTS chunks_tsv ON chunks USING gin (tsv);
CREATE INDEX IF NOT EXISTS chunks_vec ON chunks USING hnsw (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS traces (
  id text PRIMARY KEY, created_at timestamptz DEFAULT now(), question text, steps jsonb, report jsonb
);
CREATE TABLE IF NOT EXISTS actions (
  id serial PRIMARY KEY, trace_id text, kind text, payload jsonb,
  status text DEFAULT 'pending', decided_at timestamptz
);
"""


def connect():
    conn = psycopg.connect(DATABASE_URL, row_factory=dict_row, autocommit=True)
    try:
        register_vector(conn)
    except psycopg.ProgrammingError:
        pass  # extension not created yet; init_schema registers it after
    return conn


def _configure(conn):
    register_vector(conn)


_pool: ConnectionPool | None = None


def pool() -> ConnectionPool:
    """Opened on first use, so importing the app never touches the database."""
    global _pool
    if _pool is None:
        _pool = ConnectionPool(
            DATABASE_URL, min_size=1, max_size=10, open=True, configure=_configure,
            kwargs={"row_factory": dict_row, "autocommit": True, "prepare_threshold": None},
        )
        atexit.register(_pool.close)
    return _pool


@contextmanager
def session():
    with pool().connection() as conn:
        yield conn


def init_schema(conn):
    conn.execute(SCHEMA)
    register_vector(conn)
