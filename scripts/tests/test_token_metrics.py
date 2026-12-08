import json
from pathlib import Path
from typing import Any

from scripts.token_metrics import read_rollout, run_rows, update_files


def event(kind: str, **payload: Any) -> dict[str, Any]:
    return {"type": kind, "timestamp": "2026-12-08T18:00:00+00:00", "payload": payload}


def usage(count: int) -> dict[str, int]:
    return {
        "input_tokens": count * 7,
        "cached_input_tokens": count * 3,
        "output_tokens": count * 2,
        "reasoning_output_tokens": count,
        "total_tokens": count * 9,
    }


def write_rollout(directory: Path, events: list[dict[str, Any]]) -> Path:
    rollout = directory / "rollout.jsonl"
    rollout.write_text("".join(json.dumps(row) + "\n" for row in events))
    return rollout


def test_prefers_response_records_and_reimports_without_duplicates(
    tmp_path: Path,
) -> None:
    response = event(
        "token_usage_record",
        turn_id="first",
        response_id="one",
        model="example",
        usage=usage(2),
    )
    path = write_rollout(
        tmp_path,
        [
            event("session_meta", id="session"),
            event("event_msg", type="task_started", turn_id="first"),
            event("turn_context", turn_id="first", model="example", effort="high"),
            event(
                "event_msg", type="token_count", info={"total_token_usage": usage(2)}
            ),
            response,
            response,
            event("event_msg", type="task_complete", turn_id="first", duration_ms=10),
            event("event_msg", type="task_started", turn_id="second"),
            event(
                "token_usage_record",
                turn_id="second",
                response_id="two",
                model="other",
                usage=usage(3),
            ),
        ],
    )
    session, runs = read_rollout(path)
    assert session == "session"
    first = run_rows(session, "first", runs["first"], "planning", 0, [])
    second = run_rows(session, "second", runs["second"], "preparation", 0, [])
    metrics = tmp_path / "metrics"
    update_files(metrics, first + second)
    update_files(metrics, first)

    rows = [
        json.loads(line)
        for line in (metrics / "token-usage.jsonl").read_text().splitlines()
    ]
    assert len(rows) == 2
    assert sum(row["total_tokens"] for row in rows) == 45
    assert rows[0]["duration_ms"] == 10
    assert rows[1]["result"] == "in_progress"
    assert (
        "| Total geral | 35* | 15* | 10* | 5* | 45* |"
        in (metrics / "REPORT.md").read_text()
    )


def test_calculates_legacy_deltas_and_preserves_missing_values(tmp_path: Path) -> None:
    path = write_rollout(
        tmp_path,
        [
            event("session_meta", id="session"),
            event("event_msg", type="task_started", turn_id="first"),
            event(
                "event_msg", type="token_count", info={"total_token_usage": usage(4)}
            ),
            event(
                "event_msg", type="token_count", info={"total_token_usage": usage(4)}
            ),
            event("event_msg", type="task_complete", turn_id="first"),
            event("event_msg", type="task_started", turn_id="second"),
            event(
                "event_msg", type="token_count", info={"total_token_usage": usage(7)}
            ),
            event("event_msg", type="token_count", info={"last_token_usage": usage(1)}),
            event(
                "event_msg", type="token_count", info={"total_token_usage": usage(8)}
            ),
            event("event_msg", type="task_started", turn_id="missing"),
        ],
    )
    session, runs = read_rollout(path)
    assert session == "session"
    for name in ("first", "second"):
        [row] = run_rows(session, name, runs[name], "preparation", 0, [])
        assert row["total_tokens"] == 36
        assert row["source"] == "token_count"
    [missing] = run_rows(session, "missing", runs["missing"], "preparation", 0, [])
    assert missing["total_tokens"] is None
    assert missing["limitations"]
