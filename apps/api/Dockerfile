FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.5.11 /uv /bin/uv
WORKDIR /app
COPY pyproject.toml ./
COPY atlas ./atlas
RUN uv sync --no-dev
EXPOSE 8000
CMD ["sh", "-c", "uv run python -m atlas.setup && uv run uvicorn atlas.main:app --host 0.0.0.0 --port 8000"]
