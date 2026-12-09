from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response

from app.auth.dependencies import CurrentUser, Database, require_roles, unauthorized
from app.auth.schemas import UserResponse
from app.auth.sessions import EmailAlreadyUsed, InvalidSession
from app.users.administration import (
    AccountNotFound,
    create_administrator,
    deactivate_administrator,
    edit_administrator,
    list_administrators,
)
from app.users.identity import Role
from app.users.profile import CurrentPasswordRequired, update_profile
from app.users.schemas import (
    AdministratorCreate,
    AdministratorPage,
    AdministratorResponse,
    IdentityInput,
    ProfileUpdate,
)

administrators = APIRouter(
    prefix="/api/admin/administrators",
    tags=["Administradores"],
    dependencies=[Depends(require_roles(Role.MASTER))],
)
AccountId = Annotated[int, Path(ge=1, le=2_147_483_647)]


@administrators.get("")
def index(
    response: Response,
    db: Database,
    search: Annotated[str, Query(max_length=255)] = "",
    active: bool | None = None,
    page: Annotated[int, Query(ge=1, le=2_147_483_647)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> AdministratorPage:
    users, total = list_administrators(
        db, search=search.strip(), active=active, page=page, page_size=page_size
    )
    response.headers["Cache-Control"] = "no-store"
    return AdministratorPage(
        items=[AdministratorResponse.model_validate(user) for user in users],
        total=total,
    )


@administrators.post("", status_code=201)
def create(payload: AdministratorCreate, db: Database) -> AdministratorResponse:
    try:
        user = create_administrator(
            db,
            name=payload.name,
            last_name=payload.last_name,
            email=payload.email,
            password=payload.password.get_secret_value(),
        )
    except EmailAlreadyUsed:
        raise HTTPException(409, "E-mail já cadastrado.") from None
    return AdministratorResponse.model_validate(user)


@administrators.put("/{user_id}")
def edit(
    user_id: AccountId, payload: IdentityInput, db: Database
) -> AdministratorResponse:
    try:
        user = edit_administrator(
            db,
            user_id,
            name=payload.name,
            last_name=payload.last_name,
            email=payload.email,
        )
    except AccountNotFound:
        raise HTTPException(404, "Administrador não encontrado.") from None
    except EmailAlreadyUsed:
        raise HTTPException(409, "E-mail já cadastrado.") from None
    return AdministratorResponse.model_validate(user)


@administrators.post("/{user_id}/deactivate")
def deactivate(user_id: AccountId, db: Database) -> AdministratorResponse:
    try:
        user = deactivate_administrator(db, user_id, datetime.now(UTC))
    except AccountNotFound:
        raise HTTPException(404, "Administrador não encontrado.") from None
    return AdministratorResponse.model_validate(user)


profile = APIRouter(prefix="/api/users", tags=["Perfil"])


@profile.put("/me")
def edit_profile(
    payload: ProfileUpdate, response: Response, db: Database, user: CurrentUser
) -> UserResponse:
    try:
        updated = update_profile(
            db,
            user.id,
            name=payload.name,
            last_name=payload.last_name,
            email=payload.email,
            current_password=(
                payload.current_password.get_secret_value()
                if payload.current_password is not None
                else None
            ),
            new_password=(
                payload.new_password.get_secret_value()
                if payload.new_password is not None
                else None
            ),
            now=datetime.now(UTC),
        )
    except CurrentPasswordRequired:
        raise HTTPException(403, "Informe a senha atual correta.") from None
    except EmailAlreadyUsed:
        raise HTTPException(409, "E-mail já cadastrado.") from None
    except InvalidSession:
        raise unauthorized() from None

    response.headers["Cache-Control"] = "no-store"
    return UserResponse.model_validate(updated)
