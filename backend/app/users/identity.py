from enum import StrEnum


class Role(StrEnum):
    MASTER = "master"
    ADMIN = "admin"
    COLLABORATOR = "collaborator"


def normalize_email(email: str) -> str:
    return email.strip().lower()
