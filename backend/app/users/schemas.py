from pydantic import BaseModel, ConfigDict, SecretStr

from app.auth.schemas import Email, Name, NewPassword, UserResponse


class IdentityInput(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)

    name: Name
    last_name: Name
    email: Email


class ManagedUserCreate(IdentityInput):
    password: NewPassword


class ManagedUserResponse(UserResponse):
    is_active: bool


class ManagedUserPage(BaseModel):
    items: list[ManagedUserResponse]
    total: int


class ProfileUpdate(IdentityInput):
    current_password: SecretStr | None = None
    new_password: NewPassword | None = None
