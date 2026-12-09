import json
import shutil
from pathlib import Path

import pytest

from scripts.validate_sprints import EXPECTED_SPRINTS, ROOT, validate


@pytest.fixture
def project(tmp_path: Path) -> Path:
    shutil.copytree(ROOT / ".AI/schemas", tmp_path / ".AI/schemas")
    skill = tmp_path / ".agents/skills/example/SKILL.md"
    skill.parent.mkdir(parents=True)
    skill.write_text("---\nname: example\ndescription: Fixture\n---\n")
    sprints = tmp_path / ".AI/sprints"
    sprints.mkdir()
    for number in sorted(EXPECTED_SPRINTS):
        task = {
            "id": f"TASK-{number:03d}",
            "title": "Exemplo",
            "description": "Task de teste do Harness.",
            "status": "pending",
            "priority": "high",
            "dependencies": [f"TASK-{number - 1:03d}"] if number > 1 else [],
            "skills": ["example"],
            "acceptance_criteria": ["A task é aceita pelo schema."],
            "progress": {
                "description": "",
                "completed_steps": [],
                "pending_steps": [],
                "modified_files": [],
                "blockers": [],
                "last_updated_at": None,
            },
            "validation": {
                "commands": ["make validate"],
                "passed": None,
                "results": [],
            },
            "review": {"status": "pending", "feedback": []},
        }
        (sprints / f"sprint-{number:02d}.json").write_text(json.dumps([task]))
    return tmp_path


def test_planned_sprints_pass(project: Path) -> None:
    count, errors = validate(project)
    assert count == len(EXPECTED_SPRINTS)
    assert errors == []


def test_malformed_date_and_unavailable_skill(project: Path) -> None:
    first = project / ".AI/sprints/sprint-01.json"
    tasks = json.loads(first.read_text())
    tasks[0]["progress"]["last_updated_at"] = "08/12/2026"
    first.write_text(json.dumps(tasks))
    _, errors = validate(project)
    assert any("last_updated_at" in error for error in errors)

    tasks[0]["progress"]["last_updated_at"] = None
    tasks[0]["skills"].append("unavailable-skill")
    first.write_text(json.dumps(tasks))
    _, errors = validate(project)
    assert any("Skill indisponível unavailable-skill" in error for error in errors)


def test_duplicate_ids_missing_dependencies_and_cycle(project: Path) -> None:
    first = project / ".AI/sprints/sprint-01.json"
    tasks = json.loads(first.read_text())
    tasks[0]["dependencies"] = ["TASK-002", "OTHER-001"]
    tasks.append(tasks[0])
    first.write_text(json.dumps(tasks))
    _, errors = validate(project)
    assert any("ID duplicado" in error for error in errors)
    assert any("dependência inexistente OTHER-001" in error for error in errors)
    assert any("ciclo de dependências" in error for error in errors)
    assert any("depende de sprint posterior" in error for error in errors)


def test_detects_a_sprint_moved_without_ready_tasks(project: Path) -> None:
    review = project / ".AI/analyse"
    review.mkdir()
    (project / ".AI/sprints/sprint-01.json").rename(review / "sprint-01.json")
    _, errors = validate(project)
    assert any("pending incompatível com .AI/analyse" in error for error in errors)
