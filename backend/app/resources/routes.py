import re
from datetime import time
from typing import Annotated, Self
from urllib.parse import unquote, urlsplit

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    HttpUrl,
    StringConstraints,
    TypeAdapter,
    field_validator,
    model_validator,
)

from app.auth.dependencies import Database, require_roles
from app.auth.schemas import Name
from app.reservations.policy import WeeklyWindow
from app.reservations.service import (
    ResourceHasFutureReservations,
    ResourceHasOpenReservations,
)
from app.resources.images import (
    MAX_BASE64_LENGTH,
    InvalidResourceImage,
    decode_resource_image,
)
from app.resources.service import (
    ResourceCategoryInactive,
    ResourceCategoryNotFound,
    ResourceData,
    ResourceNotFound,
    deactivate_resource,
    get_resource_image,
    list_resources,
    read_resource,
    save_resource,
)
from app.users.identity import Role

MAX_INT = 2_147_483_647
PositiveInt = Annotated[int, Field(strict=True, gt=0, le=MAX_INT)]
ResourceId = Annotated[int, Path(ge=1, le=MAX_INT)]
http_image = TypeAdapter(HttpUrl)
image_suffix = re.compile(r"\.(?:avif|bmp|gif|ico|jpe?g|png|svg|webp)$", re.IGNORECASE)


class WindowResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    day_of_week: int
    start_time: time
    end_time: time


class WindowInput(WindowResponse):
    model_config = ConfigDict(extra="forbid")
    day_of_week: Annotated[int, Field(strict=True, ge=0, le=6)]

    @field_validator("start_time", "end_time", mode="before")
    @classmethod
    def local_minutes(cls, value: object) -> object:
        if not isinstance(value, str) or not re.fullmatch(
            r"(?:[01][0-9]|2[0-3]):[0-5][0-9](?::00)?", value
        ):
            raise ValueError("Informe um horário local em horas e minutos.")
        return value

    @model_validator(mode="after")
    def validate_order(self) -> Self:
        if self.start_time >= self.end_time:
            raise ValueError("O início deve ser anterior ao fim no mesmo dia.")
        return self


class ResourceFields(BaseModel):
    category_id: int
    name: str
    location: str
    capacity: int
    min_booking_minutes: int
    max_booking_minutes: int
    slot_interval_minutes: int


class ResourceInput(ResourceFields):
    model_config = ConfigDict(extra="forbid")
    category_id: PositiveInt
    name: Name
    location: Name
    capacity: PositiveInt
    image_url: (
        Annotated[
            str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2048)
        ]
        | None
    ) = None
    image_upload: (
        Annotated[str, Field(min_length=1, max_length=MAX_BASE64_LENGTH)] | None
    ) = None
    min_booking_minutes: PositiveInt
    max_booking_minutes: PositiveInt
    slot_interval_minutes: PositiveInt
    availability: Annotated[list[WindowInput], Field(min_length=1, max_length=7)]

    @field_validator("image_url")
    @classmethod
    def validate_image(cls, value: str | None) -> str | None:
        if value is None:
            return None
        try:
            decoded = unquote(value, errors="strict")
        except UnicodeDecodeError:
            raise ValueError("Informe uma URL de imagem válida.") from None
        if re.search(r"%(?![0-9a-fA-F]{2})", value) or any(
            char.isspace() or ord(char) < 32 or char == "\\" for char in value
        ):
            raise ValueError("Informe uma URL HTTP(S) ou um caminho local de imagem.")
        if value.startswith("/"):
            if (
                decoded.startswith("//")
                or "\\" in decoded
                or any(ord(char) < 32 for char in decoded)
            ):
                raise ValueError("Informe um caminho local de imagem válido.")
            if not image_suffix.search(unquote(urlsplit(value).path)):
                raise ValueError(
                    "O caminho local deve terminar com uma extensão de imagem."
                )
            return value
        if not re.match(r"^https?://", value, re.IGNORECASE):
            raise ValueError("Informe uma URL HTTP(S) ou um caminho local de imagem.")
        url = http_image.validate_python(value)
        if url.username is not None or url.password is not None:
            raise ValueError("A URL da imagem deve estar livre de credenciais.")
        return str(url)

    @model_validator(mode="after")
    def validate_policy(self) -> Self:
        if self.image_upload is not None and self.image_url is not None:
            raise ValueError("Informe apenas uma imagem.")
        interval = self.slot_interval_minutes
        minimum = self.min_booking_minutes
        maximum = self.max_booking_minutes
        if interval not in (15, 30, 60, 90, 120):
            raise ValueError("Escolha um intervalo de 15, 30, 60, 90 ou 120 minutos.")
        if minimum > maximum or minimum % interval or maximum % interval:
            raise ValueError(
                "As durações devem ser múltiplos do intervalo, com mínimo até o máximo."
            )
        if len({window.day_of_week for window in self.availability}) != len(
            self.availability
        ):
            raise ValueError("Informe somente um horário para cada dia.")
        return self

    def to_data(self) -> ResourceData:
        return ResourceData(
            **self.model_dump(exclude={"availability", "image_upload"}),
            availability=tuple(
                WeeklyWindow(window.day_of_week, window.start_time, window.end_time)
                for window in self.availability
            ),
        )


class ResourceCategory(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    is_active: bool


class ResourceResponse(ResourceFields):
    model_config = ConfigDict(from_attributes=True)
    id: int
    is_active: bool
    image_url: str
    category: ResourceCategory
    availability: list[WindowResponse]


class ResourcePage(BaseModel):
    items: list[ResourceResponse]
    total: int


router = APIRouter(
    prefix="/api/admin/resources",
    tags=["Recursos"],
    dependencies=[Depends(require_roles(Role.MASTER, Role.ADMIN))],
)


@router.get("")
def index(
    response: Response,
    db: Database,
    search: Annotated[str, Query(max_length=255)] = "",
    active: bool | None = None,
    category_id: Annotated[int | None, Query(ge=1, le=MAX_INT)] = None,
    page: Annotated[int, Query(ge=1, le=MAX_INT)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> ResourcePage:
    rows, total = list_resources(
        db,
        search=search.strip(),
        active=active,
        category_id=category_id,
        page=page,
        page_size=page_size,
    )
    response.headers["Cache-Control"] = "no-store"
    return ResourcePage(
        items=[ResourceResponse.model_validate(row) for row in rows], total=total
    )


@router.get("/{resource_id}")
def detail(
    resource_id: ResourceId, response: Response, db: Database
) -> ResourceResponse:
    try:
        resource = read_resource(db, resource_id)
    except ResourceNotFound:
        raise HTTPException(404, "Recurso não encontrado.") from None
    response.headers["Cache-Control"] = "no-store"
    return ResourceResponse.model_validate(resource)


def _save(
    payload: ResourceInput, db: Database, resource_id: int | None = None
) -> ResourceResponse:
    if (
        resource_id is None
        and payload.image_url is None
        and payload.image_upload is None
    ):
        raise HTTPException(422, "Selecione a imagem do recurso.")
    try:
        image = (
            decode_resource_image(payload.image_upload)
            if payload.image_upload is not None
            else None
        )
        resource = save_resource(db, payload.to_data(), resource_id, image=image)
    except InvalidResourceImage:
        raise HTTPException(
            422, "A imagem deve ser um JPEG, PNG ou WebP válido de até 4 MB."
        ) from None
    except ResourceNotFound:
        raise HTTPException(404, "Recurso não encontrado.") from None
    except ResourceCategoryNotFound:
        raise HTTPException(404, "Categoria não encontrada.") from None
    except ResourceCategoryInactive:
        raise HTTPException(409, "Selecione uma categoria ativa.") from None
    except ResourceHasFutureReservations:
        raise HTTPException(
            409, "A alteração invalida reservas futuras do recurso."
        ) from None
    return ResourceResponse.model_validate(resource)


@router.post("", status_code=201)
def create(payload: ResourceInput, db: Database) -> ResourceResponse:
    return _save(payload, db)


@router.put("/{resource_id}")
def edit(
    resource_id: ResourceId, payload: ResourceInput, db: Database
) -> ResourceResponse:
    return _save(payload, db, resource_id)


@router.post("/{resource_id}/deactivate")
def deactivate(resource_id: ResourceId, db: Database) -> ResourceResponse:
    try:
        resource = deactivate_resource(db, resource_id)
    except ResourceNotFound:
        raise HTTPException(404, "Recurso não encontrado.") from None
    except ResourceHasOpenReservations:
        raise HTTPException(
            409, "O recurso tem reservas futuras ou em andamento."
        ) from None
    return ResourceResponse.model_validate(resource)


@router.get(
    "/{resource_id}/image",
    responses={200: {"content": {"image/jpeg": {}, "image/png": {}, "image/webp": {}}}},
)
def image(resource_id: ResourceId, db: Database) -> Response:
    return resource_image_response(db, resource_id)


def resource_image_response(
    db: Database, resource_id: int, *, active_only: bool = False
) -> Response:
    try:
        uploaded = get_resource_image(db, resource_id, active_only=active_only)
    except ResourceNotFound:
        raise HTTPException(404, "Imagem não encontrada.") from None
    return Response(
        content=uploaded.content,
        media_type=uploaded.media_type,
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
