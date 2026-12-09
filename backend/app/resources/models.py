from datetime import datetime, time
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Identity,
    LargeBinary,
    SmallInteger,
    String,
    Text,
    Time,
    func,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.categories.models import Category


class Resource(Base):
    __tablename__ = "resources"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    category_id: Mapped[int] = mapped_column(
        ForeignKey("categories.id", ondelete="RESTRICT")
    )
    name: Mapped[str] = mapped_column(String(255))
    location: Mapped[str] = mapped_column(String(255))
    capacity: Mapped[int]
    image_url: Mapped[str] = mapped_column(Text)
    image_content: Mapped[bytes | None] = mapped_column(LargeBinary, deferred=True)
    image_media_type: Mapped[str | None] = mapped_column(String(16), deferred=True)
    is_active: Mapped[bool] = mapped_column(Boolean, server_default=true())
    min_booking_minutes: Mapped[int]
    max_booking_minutes: Mapped[int]
    slot_interval_minutes: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    category: Mapped["Category"] = relationship(lazy="selectin")
    availability: Mapped[list["ResourceAvailability"]] = relationship(
        cascade="all, delete-orphan",
        lazy="selectin",
        order_by="ResourceAvailability.day_of_week",
    )


class ResourceAvailability(Base):
    __tablename__ = "resource_availability"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    resource_id: Mapped[int] = mapped_column(
        ForeignKey("resources.id", ondelete="RESTRICT")
    )
    day_of_week: Mapped[int] = mapped_column(SmallInteger)
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)
