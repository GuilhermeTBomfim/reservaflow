from fastapi import APIRouter, Depends, Response

from app.auth.dependencies import Database, require_roles
from app.dashboard.schemas import DashboardResponse
from app.dashboard.service import admin_dashboard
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
