from typing import Literal

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.auth.routes import router as auth_router
from app.categories.routes import router as categories_router
from app.dashboard.routes import collaborator_router as collaborator_dashboard_router
from app.dashboard.routes import router as dashboard_router
from app.reservations.collaborator_routes import (
    router as collaborator_reservations_router,
)
from app.reservations.routes import router as reservations_router
from app.resources.catalog_routes import router as catalog_router
from app.resources.routes import router as resources_router
from app.users.routes import administrators, collaborators, profile


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"


app = FastAPI(title="ReservaFlow")
app.include_router(auth_router)
app.include_router(administrators)
app.include_router(collaborators)
app.include_router(categories_router)
app.include_router(resources_router)
app.include_router(catalog_router)
app.include_router(reservations_router)
app.include_router(collaborator_reservations_router)
app.include_router(dashboard_router)
app.include_router(collaborator_dashboard_router)
app.include_router(profile)


@app.exception_handler(RequestValidationError)
async def validation_error(
    _: Request, exception: RequestValidationError
) -> JSONResponse:
    errors = [
        {key: error[key] for key in ("loc", "msg", "type")}
        for error in exception.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.get("/health", tags=["Ambiente"])
async def health() -> HealthResponse:
    return HealthResponse()
