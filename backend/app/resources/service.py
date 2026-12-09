from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.categories.models import Category
from app.reservations.policy import BookingPolicy, WeeklyWindow
from app.reservations.service import (
    current_policy,
    ensure_future_reservations_fit,
    ensure_resource_can_deactivate,
)
from app.resources.images import ResourceImage
from app.resources.models import Resource, ResourceAvailability


@dataclass(frozen=True)
class ResourceData:
    category_id: int
    name: str
    location: str
    capacity: int
    image_url: str | None
    min_booking_minutes: int
    max_booking_minutes: int
    slot_interval_minutes: int
    availability: tuple[WeeklyWindow, ...]


class ResourceNotFound(Exception):
    pass


class ResourceCategoryNotFound(Exception):
    pass


class ResourceCategoryInactive(Exception):
    pass


def list_resources(
    db: Session,
    *,
    search: str,
    active: bool | None,
    category_id: int | None,
    page: int,
    page_size: int,
) -> tuple[list[Resource], int]:
    query = select(Resource).join(Category, Category.id == Resource.category_id)
    if search:
        query = query.where(
            or_(
                Resource.name.icontains(search, autoescape=True),
                Resource.location.icontains(search, autoescape=True),
                Category.name.icontains(search, autoescape=True),
            )
        )
    if active is not None:
        query = query.where(Resource.is_active.is_(active))
    if category_id is not None:
        query = query.where(Resource.category_id == category_id)
    with db.begin():
        total = db.scalar(select(func.count()).select_from(query.subquery()))
        resources = db.scalars(
            query.order_by(func.lower(Resource.name), Resource.id)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return list(resources), total or 0


def read_resource(db: Session, resource_id: int) -> Resource:
    with db.begin():
        resource = db.get(Resource, resource_id)
        if resource is None:
            raise ResourceNotFound
        return resource


def _replace_availability(
    resource: Resource, windows: tuple[WeeklyWindow, ...]
) -> None:
    existing = {window.day_of_week: window for window in resource.availability}
    updated = []
    for window in sorted(windows, key=lambda window: window.day_of_week):
        row = existing.get(window.day_of_week)
        if row is None:
            row = ResourceAvailability(day_of_week=window.day_of_week)
        row.start_time = window.start_time
        row.end_time = window.end_time
        updated.append(row)
    resource.availability = updated


def save_resource(
    db: Session,
    data: ResourceData,
    resource_id: int | None = None,
    *,
    image: ResourceImage | None = None,
) -> Resource:
    with db.begin():
        # Category deactivation acquires this same lock before checking linked resources.
        category = db.get(Category, data.category_id, with_for_update=True)
        if category is None:
            raise ResourceCategoryNotFound

        if resource_id is None:
            resource = Resource(is_active=True, image_url="")
            db.add(resource)
        else:
            stored = db.get(Resource, resource_id, with_for_update=True)
            if stored is None:
                raise ResourceNotFound
            resource = stored

        if not category.is_active and (
            resource.is_active or resource.category_id != category.id
        ):
            raise ResourceCategoryInactive

        if resource_id is not None:
            proposed = BookingPolicy.from_minutes(
                data.min_booking_minutes,
                data.max_booking_minutes,
                data.slot_interval_minutes,
                sorted(data.availability, key=lambda window: window.day_of_week),
            )
            if proposed != current_policy(resource):
                ensure_future_reservations_fit(db, resource_id, proposed)

        resource.category = category
        resource.name = data.name
        resource.location = data.location
        resource.capacity = data.capacity
        resource.min_booking_minutes = data.min_booking_minutes
        resource.max_booking_minutes = data.max_booking_minutes
        resource.slot_interval_minutes = data.slot_interval_minutes
        resource.updated_at = datetime.now(UTC)
        _replace_availability(resource, data.availability)
        if image is not None:
            if resource_id is None:
                db.flush()
            resource.image_url = (
                f"/api/admin/resources/{resource.id}/image?v={uuid4().hex}"
            )
            resource.image_content = image.content
            resource.image_media_type = image.media_type
        elif data.image_url is not None:
            resource.image_url = data.image_url
            resource.image_content = None
            resource.image_media_type = None
    return resource


def deactivate_resource(db: Session, resource_id: int) -> Resource:
    with db.begin():
        resource = db.get(Resource, resource_id, with_for_update=True)
        if resource is None:
            raise ResourceNotFound
        if resource.is_active:
            ensure_resource_can_deactivate(db, resource_id)
            resource.is_active = False
    return resource


def get_resource_image(
    db: Session, resource_id: int, *, active_only: bool = False
) -> ResourceImage:
    query = select(Resource.image_content, Resource.image_media_type).where(
        Resource.id == resource_id
    )
    if active_only:
        query = query.where(Resource.is_active.is_(True))
    with db.begin():
        image = db.execute(query).one_or_none()
    if image is None or image.image_content is None or image.image_media_type is None:
        raise ResourceNotFound
    return ResourceImage(image.image_content, image.image_media_type)
