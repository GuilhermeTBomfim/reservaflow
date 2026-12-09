"""Importa somente metadados e contadores de uso dos rollouts do Codex CLI."""

import argparse
import fcntl
import json
import os
import re
import sys
import tempfile
import time
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any

METRICS = Path(__file__).resolve().parents[1] / ".AI/metrics"
FIELDS = (
    "input_tokens",
    "cached_input_tokens",
    "output_tokens",
    "reasoning_output_tokens",
    "total_tokens",
)
PHASES = ("planning", "preparation", "implementation", "review", "correction")
Usage = dict[str, int | None]


def label(value: Any) -> str | None:
    if isinstance(value, str) and re.fullmatch(
        r"[A-Za-z0-9][A-Za-z0-9_./:-]{0,127}", value
    ):
        return value
    return None


def timestamp(value: Any) -> str | None:
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value).isoformat()
        except ValueError:
            pass
    return None


def integer(value: Any) -> int | None:
    return value if type(value) is int and value >= 0 else None


def counters(value: Any) -> Usage:
    source = value if isinstance(value, dict) else {}
    return {name: integer(source.get(name)) for name in FIELDS}


def sum_usage(usages: Iterable[Usage]) -> Usage:
    totals: Usage = dict.fromkeys(FIELDS, 0)
    for usage in usages:
        for name in FIELDS:
            current, increment = totals[name], usage.get(name)
            totals[name] = (
                current + increment
                if current is not None and increment is not None
                else None
            )
    return totals


def difference(latest: Usage, previous: Usage) -> Usage:
    delta: Usage = {}
    restarted = any(
        new is not None and old is not None and new < old
        for new, old in ((latest[name], previous[name]) for name in FIELDS)
    )
    for name in FIELDS:
        new, old = latest[name], previous[name]
        delta[name] = (
            new
            if restarted
            else new - old
            if new is not None and old is not None
            else None
        )
    return delta


@dataclass
class Run:
    model: str | None = None
    effort: str | None = None
    started_at: str | None = None
    ended_at: str | None = None
    duration_ms: int | None = None
    closed: bool = False
    responses: dict[str, tuple[str | None, Usage]] = field(default_factory=dict)
    last_turn_counter: Usage | None = None
    legacy: list[Usage] = field(default_factory=list)


def read_rollout(path: Path) -> tuple[str | None, dict[str, Run]]:
    session: str | None = None
    active_run: str | None = None
    runs: dict[str, Run] = {}
    previous: Usage = dict.fromkeys(FIELDS, 0)

    with path.open(encoding="utf-8") as stream:
        for line in stream:
            if not line.endswith("\n"):
                break  # O último evento pode ainda estar sendo gravado.
            event = json.loads(line)
            payload = event.get("payload", {})
            kind = event.get("type")
            if kind == "session_meta":
                session = label(payload.get("id")) or label(payload.get("session_id"))
                continue
            if kind == "token_usage_record":
                run_id = label(payload.get("turn_id"))
                response_id = label(payload.get("response_id"))
                if run_id and response_id:
                    run = runs.setdefault(run_id, Run())
                    run.responses[response_id] = (
                        label(payload.get("model")) or run.model,
                        counters(payload.get("usage")),
                    )
                    if isinstance(payload.get("turn_token_usage"), dict):
                        run.last_turn_counter = counters(payload["turn_token_usage"])
                continue
            if kind == "turn_context":
                context_run = label(payload.get("turn_id")) or active_run
                if context_run:
                    run = runs.setdefault(context_run, Run())
                    run.model = label(payload.get("model")) or run.model
                    run.effort = label(payload.get("effort")) or run.effort
                continue
            if kind != "event_msg":
                continue

            event_type = payload.get("type")
            if event_type == "task_started":
                active_run = label(payload.get("turn_id"))
                if active_run:
                    runs.setdefault(active_run, Run()).started_at = timestamp(
                        event.get("timestamp")
                    )
            elif event_type == "task_complete":
                closed_run = label(payload.get("turn_id")) or active_run
                if closed_run:
                    run = runs.setdefault(closed_run, Run())
                    run.ended_at = timestamp(event.get("timestamp"))
                    run.duration_ms = integer(payload.get("duration_ms"))
                    run.closed = True
                    if closed_run == active_run:
                        active_run = None
            elif event_type == "token_count" and isinstance(payload.get("info"), dict):
                info = payload["info"]
                if isinstance(info.get("total_token_usage"), dict):
                    latest = counters(info["total_token_usage"])
                    usage = difference(latest, previous)
                    previous = latest
                elif isinstance(info.get("last_token_usage"), dict):
                    usage = counters(info["last_token_usage"])
                    previous = sum_usage((previous, usage))
                else:
                    continue
                if active_run:
                    runs.setdefault(active_run, Run()).legacy.append(usage)

    return session, runs


def run_rows(
    session: str, run_id: str, run: Run, phase: str, sprint: int, tasks: list[str]
) -> list[dict[str, Any]]:
    by_model: dict[str | None, list[Usage]] = defaultdict(list)
    limitations: list[str] = []
    if run.responses:
        for model, usage in run.responses.values():
            by_model[model].append(usage)
        source = "token_usage_record"
        observed = sum_usage(usage for _, usage in run.responses.values())
        snapshot = run.last_turn_counter
        if snapshot and observed != snapshot:
            if len(by_model) == 1:
                by_model[next(iter(by_model))] = [snapshot]
                source = "turn_token_usage"
            else:
                limitations.append(
                    "Contador acumulado do turno diverge dos registros por modelo."
                )
    elif run.legacy:
        by_model[run.model] = run.legacy
        source = "token_count"
    else:
        by_model[run.model] = [counters(None)]
        source = None
        limitations.append("Contadores de uso indisponíveis no rollout.")

    rows = []
    for model, usages in sorted(by_model.items(), key=lambda pair: pair[0] or ""):
        rows.append(
            {
                "session_id": session,
                "run_id": run_id,
                "phase": phase,
                "sprint": sprint,
                "tasks": tasks,
                "model": model,
                "reasoning_effort": run.effort,
                "started_at": run.started_at,
                "ended_at": run.ended_at,
                "duration_ms": run.duration_ms,
                "result": "completed" if run.closed else "in_progress",
                "source": source,
                "limitations": limitations,
                **sum_usage(usages),
            }
        )
    return rows


def render_report(rows: list[dict[str, Any]]) -> str:
    lines = [
        "# Consumo de tokens do Codex CLI",
        "",
        "Contadores observados nos registros sanitizados. Cache e raciocínio são detalhamentos do uso",
        "e permanecem nos totais informados pelo Codex. Um modelo ou contador ausente aparece como",
        "`n/d`. Os somatórios mostram o uso conhecido, com `*` quando há campos ausentes ou execuções parciais.",
        "",
    ]
    header = "| Agrupamento | Entrada | Entrada em cache | Saída | Raciocínio | Total |"
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in rows:
        groups["Total geral"].append(row)
        groups[f"Etapa {row['phase']}"].append(row)
        groups[f"Sprint {row['sprint']:02d}"].append(row)
        groups[f"Modelo {row['model'] or 'n/d'}"].append(row)

    lines.extend([header, "| --- | ---: | ---: | ---: | ---: | ---: |"])
    for group, usage in sorted(
        groups.items(), key=lambda item: (item[0] != "Total geral", item[0])
    ):
        values = []
        partial = any(
            row["result"] != "completed" or row["limitations"] for row in usage
        )
        for name in FIELDS:
            known = [row[name] for row in usage if row[name] is not None]
            mark = "*" if partial or len(known) < len(usage) else ""
            values.append(f"{sum(known)}{mark}" if known else "n/d")
        lines.append(f"| {group} | " + " | ".join(values) + " |")

    lines.extend(["", "## Execuções", ""])
    for row in rows:
        details = list(row["limitations"])
        if row["result"] == "in_progress":
            details.append(
                "Medição parcial, disponível antes do encerramento do turno."
            )
        unavailable = [name for name in FIELDS if row[name] is None]
        if unavailable:
            details.append(f"Contadores indisponíveis: {', '.join(unavailable)}.")
        metadata = (
            "model",
            "reasoning_effort",
            "started_at",
            "ended_at",
            "duration_ms",
            "source",
        )
        missing = [name for name in metadata if row[name] is None]
        if missing:
            details.append(f"Metadados indisponíveis: {', '.join(missing)}.")
        summary = (
            f"- `{row['run_id']}` · {row['phase']} · {row['model'] or 'n/d'} · "
            f"{row['result']} · início {row['started_at'] or 'n/d'} · "
            f"duração {row['duration_ms'] if row['duration_ms'] is not None else 'n/d'} ms."
        )
        lines.append(" ".join([summary, *details]))
    return "\n".join(lines).rstrip() + "\n"


def write_atomic(path: Path, contents: str) -> None:
    with tempfile.NamedTemporaryFile(
        mode="w", dir=path.parent, encoding="utf-8", delete=False
    ) as file:
        temporary = Path(file.name)
        file.write(contents)
    try:
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def update_files(metrics: Path, additions: list[dict[str, Any]]) -> None:
    metrics.mkdir(parents=True, exist_ok=True)
    source = metrics / "token-usage.jsonl"
    with (metrics / ".metrics.lock").open("a", encoding="utf-8") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        rows = (
            [json.loads(line) for line in source.read_text().splitlines() if line]
            if source.exists()
            else []
        )
        replaced = {(row["session_id"], row["run_id"]) for row in additions}
        rows = [
            row for row in rows if (row["session_id"], row["run_id"]) not in replaced
        ]
        rows.extend(additions)
        rows.sort(
            key=lambda row: (row["started_at"] or "", row["run_id"], row["model"] or "")
        )
        if additions:
            write_atomic(
                source,
                "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
            )
        write_atomic(metrics / "REPORT.md", render_report(rows))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    collect = commands.add_parser("collect")
    collect.add_argument("--rollout", type=Path, required=True)
    collect.add_argument("--run", required=True)
    collect.add_argument("--phase", choices=PHASES, required=True)
    collect.add_argument("--sprint", type=int, choices=range(7), required=True)
    collect.add_argument("--task", action="append", default=[])
    collect.add_argument(
        "--wait", action="store_true", help="Aguarda o evento terminal do turno."
    )
    commands.add_parser("report")
    args = parser.parse_args()

    try:
        if args.command == "report":
            update_files(METRICS, [])
            return 0
        if any(not re.fullmatch(r"[A-Z][A-Z0-9]*-\d{3,}", task) for task in args.task):
            parser.error("Cada --task deve conter um identificador de task.")
        while True:
            session, runs = read_rollout(args.rollout)
            run = runs.get(args.run)
            if not session or run is None:
                parser.error("Sessão ou execução não encontrada no rollout indicado.")
            if run.closed or not args.wait:
                break
            time.sleep(2)
        update_files(
            METRICS,
            run_rows(session, args.run, run, args.phase, args.sprint, args.task),
        )
    except (OSError, ValueError, TypeError, KeyError) as error:
        print(
            f"Falha ao ler ou gravar métricas ({type(error).__name__}).",
            file=sys.stderr,
        )
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
