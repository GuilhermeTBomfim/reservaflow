from sqlalchemy import exists, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.categories.models import Category
from app.resources.models import Resource


class CategoryNotFound(Exception):
    pass


class DuplicateCategoryName(Exception):
    pass


class CategoryHasActiveResources(Exception):
    pass


def list_categories(
    db: Session, *, search: str, active: bool | None, page: int, page_size: int
) -> tuple[list[Category], int]:
    query = select(Category)
    if search:
        query = query.where(Category.name.icontains(search, autoescape=True))
    if active is not None:
        query = query.where(Category.is_active.is_(active))
    with db.begin():
        total = db.scalar(select(func.count()).select_from(query.subquery()))
        categories = db.scalars(
            query.order_by(func.lower(Category.name), Category.id)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return list(categories), total or 0


def save_category(
    db: Session, *, name: str, category_id: int | None = None
) -> Category:
    try:
        with db.begin():
            if category_id is None:
                category = Category(name=name)
                db.add(category)
            else:
                existing = db.get(Category, category_id, with_for_update=True)
                if existing is None:
                    raise CategoryNotFound
                existing.name = name
                category = existing
    except IntegrityError as error:
        if (
            getattr(getattr(error.orig, "diag", None), "constraint_name", None)
            == "uq_categories_normalized_name"
        ):
            raise DuplicateCategoryName from None
        raise
    return category


def deactivate_category(db: Session, category_id: int) -> Category:
    with db.begin():
        # Resource activation and reassignment also lock the target category first.
        category = db.get(Category, category_id, with_for_update=True)
        if category is None:
            raise CategoryNotFound
        if db.scalar(
            select(
                exists().where(
                    Resource.category_id == category_id, Resource.is_active.is_(True)
                )
            )
        ):
            raise CategoryHasActiveResources
        category.is_active = False
    return category
