SHELL := /bin/sh
.DEFAULT_GOAL := validate

UV ?= uv
NPM ?= npm
COMPOSE ?= docker compose

.PHONY: setup dev migrate bootstrap-master seed-master seed lint lint-backend lint-frontend typecheck format-check \
	test-backend test-frontend test-e2e build validate validate-sprints metrics-collect metrics-report

setup:
	$(UV) sync --project backend --locked
	$(NPM) --prefix frontend ci
	$(NPM) --prefix frontend exec -- playwright install chromium

dev:
	$(COMPOSE) up --build --wait

migrate:
	$(COMPOSE) exec -T backend alembic upgrade head

bootstrap-master:
	$(COMPOSE) run --rm --no-deps \
		-e RESERVAFLOW_MASTER_NAME -e RESERVAFLOW_MASTER_LAST_NAME \
		-e RESERVAFLOW_MASTER_EMAIL -e RESERVAFLOW_MASTER_PASSWORD \
		backend python -m app.auth.bootstrap

seed-master: bootstrap-master

seed:
	$(COMPOSE) run --rm --no-deps -e RESERVAFLOW_DEMO_PASSWORD backend python -m app.demo_seed

lint: lint-backend lint-frontend

lint-backend:
	$(UV) run --project backend --locked ruff check backend scripts

lint-frontend:
	$(NPM) --prefix frontend run lint

typecheck:
	cd backend && $(UV) run --locked mypy app migrations tests ../scripts/validate_sprints.py ../scripts/token_metrics.py
	$(NPM) --prefix frontend run typecheck

format-check:
	$(UV) run --project backend --locked ruff format --check backend scripts
	$(NPM) --prefix frontend run format:check

test-backend:
	$(UV) run --project backend --locked python -m pytest backend/tests scripts/tests

test-frontend:
	$(NPM) --prefix frontend run test

test-e2e:
	UV="$(UV)" sh scripts/test_stack.sh

build:
	$(NPM) --prefix frontend run build
	$(COMPOSE) build backend frontend

validate: validate-sprints lint typecheck format-check test-backend test-frontend test-e2e build

validate-sprints:
	$(UV) run --project backend --locked python scripts/validate_sprints.py

metrics-collect:
	$(UV) run --project backend --locked python scripts/token_metrics.py collect --rollout "$$ROLLOUT" --run "$$RUN" --phase "$$PHASE" --sprint "$$SPRINT"

metrics-report:
	$(UV) run --project backend --locked python scripts/token_metrics.py report
