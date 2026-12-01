"""python -m atlas.setup : create schema, generate Fieldstack, load and index it."""
import time

from atlas.data.generate import build
from atlas.db import init_schema, session
from atlas.ingestion.ingest import index, load_tables


def main():
    t = time.time()
    with session() as conn:
        init_schema(conn)
        data = build()
        with conn.transaction():
            load_tables(conn, data)
            index(conn, data)
        n = conn.execute("SELECT count(*) AS n FROM chunks").fetchone()["n"]
    print(f"Loaded {len(data['customers'])} customers, {len(data['tickets'])} tickets, {n} chunks in {time.time() - t:.1f}s")


if __name__ == "__main__":
    main()
