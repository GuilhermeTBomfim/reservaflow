from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from pydantic import BaseModel, ConfigDict

from app.auth.dependencies import Database, require_roles
from app.auth.schemas import Name
from app.categories.service import (
    CategoryHasActiveResources,
    CategoryNotFound,
    DuplicateCategoryName,
    deactivate_category,
    list_categories,
    save_category,
)
from app.users.identity import Role


class CategoryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    is_active: bool


class CategoryPage(BaseModel):
    items: list[CategoryResponse]
    total: int


router = APIRouter(
    prefix="/api/admin/categories",
    tags=["Categorias"],
    dependencies=[Depends(require_roles(Role.MASTER, Role.ADMIN))],
)
CategoryId = Annotated[int, Path(ge=1, le=2_147_483_647)]


@router.get("")
def index(
    response: Response,
    db: Database,
    search: Annotated[str, Query(max_length=255)] = "",
    active: bool | None = None,
    page: Annotated[int, Query(ge=1, le=2_147_483_647)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> CategoryPage:
    rows, total = list_categories(
        db, search=search.strip(), active=active, page=page, page_size=page_size
    )
    response.headers["Cache-Control"] = "no-store"
    return CategoryPage(
        items=[CategoryResponse.model_validate(row) for row in rows], total=total
    )


@router.post("", status_code=201)
def create(payload: CategoryInput, db: Database) -> CategoryResponse:
    try:
        category = save_category(db, name=payload.name)
    except DuplicateCategoryName:
        raise HTTPException(409, "Já existe uma categoria com esse nome.") from None
    return CategoryResponse.model_validate(category)


@router.put("/{category_id}")
def edit(
    category_id: CategoryId, payload: CategoryInput, db: Database
) -> CategoryResponse:
    try:
        category = save_category(db, name=payload.name, category_id=category_id)
    except CategoryNotFound:
        raise HTTPException(404, "Categoria não encontrada.") from None
    except DuplicateCategoryName:
        raise HTTPException(409, "Já existe uma categoria com esse nome.") from None
    return CategoryResponse.model_validate(category)


@router.post("/{category_id}/deactivate")
def deactivate(category_id: CategoryId, db: Database) -> CategoryResponse:
    try:
        category = deactivate_category(db, category_id)
    except CategoryNotFound:
        raise HTTPException(404, "Categoria não encontrada.") from None
    except CategoryHasActiveResources:
        raise HTTPException(409, "A categoria possui recursos ativos.") from None
    return CategoryResponse.model_validate(category)
