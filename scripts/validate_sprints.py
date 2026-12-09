"""Valida o contrato e as dependências das sprints do ReservaFlow."""

import json
import re
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
DIRECTORIES = ("sprints", "in_progress", "analyse", "finished")
EXPECTED_SPRINTS = set(range(1, 7))


def read_sprints(
    root: Path, errors: list[str]
) -> dict[str, tuple[int, dict[str, Any]]]:
    schema = json.loads((root / ".AI/schemas/task.schema.json").read_text())
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    tasks: dict[str, tuple[int, dict[str, Any]]] = {}
    seen: dict[int, str] = {}

    for directory in DIRECTORIES:
        for path in sorted((root / ".AI" / directory).glob("*.json")):
            label = path.relative_to(root).as_posix()
            match = re.fullmatch(r"sprint-(0[1-6])\.json", path.name)
            if not match:
                errors.append(f"{label}: nome de sprint inválido")
                continue
            sprint = int(match[1])
            if sprint in seen:
                errors.append(f"{label}: sprint também presente em {seen[sprint]}")
            seen[sprint] = label

            try:
                contents = json.loads(path.read_text())
            except (OSError, ValueError) as error:
                errors.append(f"{label}: {error}")
                continue
            violations = list(validator.iter_errors(contents))
            for violation in violations:
                errors.append(
                    f"{label} {violation.json_path}: violação da regra {violation.validator}"
                )
            if violations:
                continue

            for task in contents:
                task_id = task["id"]
                if task_id in tasks:
                    errors.append(f"{label}: ID duplicado {task_id}")
                    continue
                tasks[task_id] = (sprint, task)
                validate_state(directory, task, errors)
                for skill in task["skills"]:
                    if not (root / ".agents/skills" / skill / "SKILL.md").is_file():
                        errors.append(f"{task_id}: Skill indisponível {skill}")

    for missing in sorted(EXPECTED_SPRINTS - seen.keys()):
        errors.append(f"Sprint {missing:02d} ausente")
    return tasks


def validate_state(directory: str, task: dict[str, Any], errors: list[str]) -> None:
    status = task["status"]
    installed_states = {
        "sprints": {"pending"},
        "analyse": {"in_review", "finished"},
        "finished": {"finished"},
    }
    if directory in installed_states and status not in installed_states[directory]:
        errors.append(f"{task['id']}: status {status} incompatível com .AI/{directory}")
    if status in {"in_review", "finished"} and task["validation"]["passed"] is not True:
        errors.append(f"{task['id']}: status {status} exige validação aprovada")
    if status == "finished" and task["review"]["status"] != "approved":
        errors.append(f"{task['id']}: finalização exige aprovação humana")


def validate_dependencies(
    tasks: dict[str, tuple[int, dict[str, Any]]], errors: list[str]
) -> None:
    visiting: set[str] = set()
    visited: set[str] = set()

    def visit(task_id: str) -> None:
        if task_id in visiting:
            errors.append(f"{task_id}: ciclo de dependências")
            return
        if task_id in visited:
            return

        visiting.add(task_id)
        sprint, task = tasks[task_id]
        for dependency in task["dependencies"]:
            if dependency not in tasks:
                errors.append(f"{task_id}: dependência inexistente {dependency}")
                continue
            if tasks[dependency][0] > sprint:
                errors.append(f"{task_id}: depende de sprint posterior ({dependency})")
            visit(dependency)
        visiting.remove(task_id)
        visited.add(task_id)

    for task_id in tasks:
        visit(task_id)


def validate(root: Path) -> tuple[int, list[str]]:
    errors: list[str] = []
    tasks = read_sprints(root, errors)
    validate_dependencies(tasks, errors)
    return len(tasks), errors


def main() -> int:
    task_count, errors = validate(ROOT)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"{len(EXPECTED_SPRINTS)} sprints e {task_count} tasks válidas.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
