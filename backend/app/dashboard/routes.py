from fastapi import APIRouter, Depends, Response

from app.auth.dependencies import CurrentUser, Database, require_roles
from app.dashboard.schemas import CollaboratorDashboardResponse, DashboardResponse
from app.dashboard.service import admin_dashboard, collaborator_dashboard
from app.users.identity import Role

router = APIRouter(
    prefix="/api/admin/dashboard",
    tags=["Painel administrativo"],
    dependencies=[Depends(require_roles(Role.MASTER, Role.ADMIN))],
)


@router.get("")
def summary(response: Response, db: Database) -> DashboardResponse:
    response.headers["Cache-Control"] = "no-store"
    return admin_dashboard(db)


collaborator_router = APIRouter(
    prefix="/api/dashboard",
    tags=["Painel do colaborador"],
    dependencies=[Depends(require_roles(Role.COLLABORATOR))],
)


@collaborator_router.get("")
def collaborator_summary(
    response: Response, db: Database, actor: CurrentUser
) -> CollaboratorDashboardResponse:
    response.headers["Cache-Control"] = "no-store"
    return collaborator_dashboard(db, actor.id)
