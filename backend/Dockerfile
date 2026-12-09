FROM ghcr.io/astral-sh/uv:0.12.17 AS uv

FROM scratch AS cron-amd64
ADD --checksum=sha256:e618162b8c48b42027460defcfebf68349011c99c65e263a9965623a035be48f --chmod=0755 https://github.com/aptible/supercronic/releases/download/v0.2.52/supercronic-linux-amd64 /supercronic

FROM scratch AS cron-arm64
ADD --checksum=sha256:24b5a952bd025cb4d49f900b9c68e3d7c525e155296b08457cb9bc6514be2a1d --chmod=0755 https://github.com/aptible/supercronic/releases/download/v0.2.52/supercronic-linux-arm64 /supercronic

FROM cron-${TARGETARCH} AS cron

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"
WORKDIR /app

COPY --from=uv /uv /usr/local/bin/uv
COPY --from=cron /supercronic /usr/local/bin/supercronic
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev

COPY app ./app
COPY alembic.ini ./
COPY migrations ./migrations
COPY scheduler.crontab ./

RUN useradd --uid 10001 --no-create-home reservaflow
USER reservaflow

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
