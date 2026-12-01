import os

DATABASE_URL = os.getenv("DATABASE_URL_UNPOOLED") or os.getenv("DATABASE_URL", "postgresql://atlas:atlas@localhost:5433/atlas")

# "mock" is the default and costs nothing. Real providers are opt-in (see providers/llm.py).
LLM_PROVIDER = os.getenv("ATLAS_LLM", "mock")
EMBED_DIM = 256
