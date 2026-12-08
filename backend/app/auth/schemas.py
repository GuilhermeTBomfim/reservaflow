from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    SecretStr,
    StringConstraints,
    field_validator,
)

from app.users.identity import Role, normalize_email

Email = Annotated[EmailStr, AfterValidator(normalize_email), Field(max_length=254)]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)

    email: Email
    password: SecretStr


class RegistrationInput(LoginInput):
    name: Name
    last_name: Name

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value()) < 8:
            raise ValueError("A senha deve ter pelo menos 8 caracteres.")
        return value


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
