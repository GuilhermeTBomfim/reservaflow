from datetime import date, time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select

from app.auth.dependencies import Database, require_roles
from app.categories.routes import CategoryPage, CategoryResponse
from app.categories.service import list_categories
from app.reservations.routes import availability
from app.resources.catalog import list_catalog
from app.resources.models import Resource
from app.resources.routes import (
    MAX_INT,
    ResourceId,
    ResourcePage,
    ResourceResponse,
    resource_image_response,
)
from app.users.identity import Role

router = APIRouter(
    prefix="/api/catalog",
    tags=["Catálogo do colaborador"],
    dependencies=[Depends(require_roles(Role.COLLABORATOR))],
)
router.add_api_route("/availability", availability, methods=["GET"])


def catalog_resource(resource: Resource) -> ResourceResponse:
    result = ResourceResponse.model_validate(resource)
    uploaded_prefix = f"/api/admin/resources/{resource.id}/image?v="
    if result.image_url.startswith(uploaded_prefix):
        result.image_url = result.image_url.replace("/api/admin", "/api/catalog", 1)
    return result


@router.get("/resources")
def resources(
    response: Response,
    db: Database,
    search: Annotated[str, Query(max_length=255)] = "",
    category_id: Annotated[int | None, Query(ge=1, le=MAX_INT)] = None,
    day: Annotated[date | None, Query(alias="date")] = None,
    start_time: Annotated[
        str | None, Query(pattern=r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")
    ] = None,
    duration_minutes: Annotated[int | None, Query(ge=1, le=MAX_INT)] = None,
    page: Annotated[int, Query(ge=1, le=MAX_INT)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> ResourcePage:
    if (day is None) != (start_time is None) or (
        duration_minutes is not None and day is None
    ):
        raise HTTPException(
            422, "Informe a data e o horário para filtrar por disponibilidade."
        )
    rows, total = list_catalog(
        db,
        search=search.strip(),
        category_id=category_id,
        day=day,
        start_time=time.fromisoformat(start_time) if start_time else None,
        duration_minutes=duration_minutes,
        page=page,
        page_size=page_size,
    )
    response.headers["Cache-Control"] = "no-store"
    return ResourcePage(items=[catalog_resource(row) for row in rows], total=total)


@router.get("/categories")
def categories(
    response: Response,
    db: Database,
    page: Annotated[int, Query(ge=1, le=MAX_INT)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> CategoryPage:
    rows, total = list_categories(
        db, search="", active=True, page=page, page_size=page_size
    )
    response.headers["Cache-Control"] = "no-store"
    return CategoryPage(
        items=[CategoryResponse.model_validate(row) for row in rows], total=total
    )


@router.get("/resources/{resource_id}")
def detail(
    resource_id: ResourceId, response: Response, db: Database
) -> ResourceResponse:
    with db.begin():
        resource = db.scalar(
            select(Resource).where(
                Resource.id == resource_id, Resource.is_active.is_(True)
            )
        )
        if resource is None:
            raise HTTPException(404, "Recurso ativo não encontrado.")
        response.headers["Cache-Control"] = "no-store"
        return catalog_resource(resource)


@router.get(
    "/resources/{resource_id}/image",
    responses={200: {"content": {"image/jpeg": {}, "image/png": {}, "image/webp": {}}}},
)
def image(resource_id: ResourceId, db: Database) -> Response:
    return resource_image_response(db, resource_id, active_only=True)
