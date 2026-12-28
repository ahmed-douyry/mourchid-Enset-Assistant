FROM python:3.15-slim@sha256:0f67aa500f18586fe4e9bb124c4431661e28e5254fddab76027fc8b8fc751b8a AS builder

COPY --from=ghcr.io/astral-sh/uv@sha256:841c8e6fe30a8b07b4478d12d0c608cba6de66102d29d65d1cc423af86051563 /uv /bin/uv

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project

COPY app ./app
RUN uv sync --locked --no-dev

FROM python:3.15-slim@sha256:0f67aa500f18586fe4e9bb124c4431661e28e5254fddab76027fc8b8fc751b8a

WORKDIR /app
COPY --from=builder /app/.venv /app/.venv
COPY --from=builder /app/app /app/app

# L’image finale utilise le venv construit par uv, sans les outils de build globaux.
RUN python -m pip uninstall -y setuptools wheel && python -m pip uninstall -y pip

RUN groupadd --gid 10001 mourchid \
    && useradd --uid 10001 --gid 10001 --no-create-home mourchid \
    && mkdir -p /app/app/data/raw /app/app/data/processed /app/model-cache \
    && chown -R mourchid:mourchid /app/app/data /app/model-cache

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONPATH=/app

USER mourchid

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
