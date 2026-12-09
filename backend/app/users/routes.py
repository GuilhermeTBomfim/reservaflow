from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response

from app.auth.dependencies import CurrentUser, Database, require_roles, unauthorized
from app.auth.schemas import UserResponse
from app.auth.sessions import EmailAlreadyUsed, InvalidSession
from app.users.administration import (
    AccountNotFound,
    create_managed_user,
    deactivate_managed_user,
    edit_managed_user,
    list_managed_users,
)
from app.users.identity import Role
from app.users.profile import CurrentPasswordRequired, update_profile
from app.users.schemas import (
    IdentityInput,
    ManagedUserCreate,
    ManagedUserPage,
    ManagedUserResponse,
    ProfileUpdate,
)

AccountId = Annotated[int, Path(ge=1, le=2_147_483_647)]


def managed_users_router(
    path: str, tag: str, account_label: str, role: Role, *allowed: Role
) -> APIRouter:
    router = APIRouter(
        prefix=f"/api/admin/{path}",
        tags=[tag],
        dependencies=[Depends(require_roles(*allowed))],
    )

    @router.get("")
    def index(
        response: Response,
        db: Database,
        search: Annotated[str, Query(max_length=255)] = "",
        active: bool | None = None,
        page: Annotated[int, Query(ge=1, le=2_147_483_647)] = 1,
        page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    ) -> ManagedUserPage:
        users, total = list_managed_users(
            db,
            role=role,
            search=search.strip(),
            active=active,
            page=page,
            page_size=page_size,
        )
        response.headers["Cache-Control"] = "no-store"
        return ManagedUserPage(
            items=[ManagedUserResponse.model_validate(user) for user in users],
            total=total,
        )

    @router.post("", status_code=201)
    def create(payload: ManagedUserCreate, db: Database) -> ManagedUserResponse:
        try:
            user = create_managed_user(
                db,
                role=role,
                name=payload.name,
                last_name=payload.last_name,
                email=payload.email,
                password=payload.password.get_secret_value(),
            )
        except EmailAlreadyUsed:
            raise HTTPException(409, "E-mail já cadastrado.") from None
        return ManagedUserResponse.model_validate(user)

    @router.put("/{user_id}")
    def edit(
        user_id: AccountId, payload: IdentityInput, db: Database
    ) -> ManagedUserResponse:
        try:
            user = edit_managed_user(
                db,
                user_id,
                role=role,
                name=payload.name,
                last_name=payload.last_name,
                email=payload.email,
            )
        except AccountNotFound:
            raise HTTPException(404, f"{account_label} não encontrado.") from None
        except EmailAlreadyUsed:
            raise HTTPException(409, "E-mail já cadastrado.") from None
        return ManagedUserResponse.model_validate(user)

    @router.post("/{user_id}/deactivate")
    def deactivate(user_id: AccountId, db: Database) -> ManagedUserResponse:
        try:
            user = deactivate_managed_user(db, user_id, datetime.now(UTC), role=role)
        except AccountNotFound:
            raise HTTPException(404, f"{account_label} não encontrado.") from None
        return ManagedUserResponse.model_validate(user)

    return router


administrators = managed_users_router(
    "administrators", "Administradores", "Administrador", Role.ADMIN, Role.MASTER
)
collaborators = managed_users_router(
    "collaborators",
    "Colaboradores",
    "Colaborador",
    Role.COLLABORATOR,
    Role.MASTER,
    Role.ADMIN,
)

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
