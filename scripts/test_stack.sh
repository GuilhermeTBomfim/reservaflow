#!/bin/sh
set -eu

# A execução usa um projeto e portas próprios, com PostgreSQL em tmpfs.
project="reservaflow-check-$(date +%s)-$$"
export RESERVAFLOW_FRONTEND_PORT=0 RESERVAFLOW_BACKEND_PORT=0 RESERVAFLOW_MAILPIT_PORT=0
export RESERVAFLOW_AUTH_JWT_SECRET="$(python3 -c 'from secrets import token_hex; print(token_hex(32))')"
export RESERVAFLOW_PUBLIC_URL=http://127.0.0.1:5173
export RESERVAFLOW_SMTP_HOST=mailpit RESERVAFLOW_SMTP_PORT=1025 RESERVAFLOW_SMTP_SECURITY=plain
export RESERVAFLOW_SMTP_USERNAME= RESERVAFLOW_SMTP_PASSWORD=

compose() {
    docker compose --project-name "$project" --env-file .env.example \
        -f docker-compose.yml -f docker-compose.test.yml "$@"
}

cleanup() {
    status=$?
    if [ "$status" -ne 0 ]; then
        compose ps --all || true
        compose logs --tail 20 frontend || true
    fi
    compose down
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

compose up --build --wait --wait-timeout 120
compose exec -T backend alembic upgrade head
compose exec -T backend python - <<'PY'
import os
from smtplib import SMTP

from sqlalchemy import text

from app.database import make_engine

engine = make_engine()
with engine.connect() as connection:
    assert connection.scalar(text("SELECT 1")) == 1
engine.dispose()
print("PostgreSQL: conexão SQLAlchemy/Psycopg verificada.")

with SMTP(os.environ["RESERVAFLOW_SMTP_HOST"], int(os.environ["RESERVAFLOW_SMTP_PORT"]), timeout=5) as server:
    assert server.noop()[0] == 250
print("Mailpit: SMTP disponível.")
PY

address=$(compose port frontend 5173)
postgres_address=$(compose port postgres 5432)
mailpit_address=$(compose port mailpit 8025)
RESERVAFLOW_TEST_POSTGRES=1 \
    RESERVAFLOW_TEST_STACK_URL="http://$address" RESERVAFLOW_TEST_MAILPIT_URL="http://$mailpit_address" \
    RESERVAFLOW_DB_HOST=127.0.0.1 RESERVAFLOW_DB_PORT="${postgres_address##*:}" \
    RESERVAFLOW_DB_NAME=reservaflow RESERVAFLOW_DB_USER=reservaflow \
    RESERVAFLOW_DB_PASSWORD=reservaflow_local \
    "${UV:-uv}" run --project backend --locked python -m pytest backend/tests
export RESERVAFLOW_E2E_URL="http://$address"
npm --prefix frontend run test:e2e
