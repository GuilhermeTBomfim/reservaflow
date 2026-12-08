from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    SecretStr,
    StringConstraints,
)

from app.users.identity import Role, normalize_email

Email = Annotated[EmailStr, AfterValidator(normalize_email), Field(max_length=254)]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]


def validate_new_password(value: SecretStr) -> SecretStr:
    if len(value.get_secret_value()) < 8:
        raise ValueError("A senha deve ter pelo menos 8 caracteres.")
    return value


NewPassword = Annotated[SecretStr, AfterValidator(validate_new_password)]


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)

    email: Email
    password: SecretStr


class RegistrationInput(LoginInput):
    password: NewPassword
    name: Name
    last_name: Name


class RecoveryInput(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)

    email: Email


class ResetInput(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)

    token: Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{43}$")]
    password: NewPassword


class RecoveryResponse(BaseModel):
    message: str = (
        "Se houver uma conta ativa com esse e-mail, enviaremos as instruções."
    )


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    last_name: str
    email: str
    role: Role


class AccessResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
