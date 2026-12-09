from base64 import b64decode
from binascii import Error as Base64Error
from dataclasses import dataclass
from io import BytesIO

from PIL import Image

MAX_IMAGE_BYTES = 4 * 1024 * 1024
MAX_BASE64_LENGTH = 4 * ((MAX_IMAGE_BYTES + 2) // 3)
MAX_IMAGE_PIXELS = 16_000_000
IMAGE_TYPES = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}


class InvalidResourceImage(Exception):
    pass


@dataclass(frozen=True)
class ResourceImage:
    content: bytes
    media_type: str


def decode_resource_image(value: str) -> ResourceImage:
    try:
        content = b64decode(value, validate=True)
        if not content or len(content) > MAX_IMAGE_BYTES:
            raise InvalidResourceImage
        with Image.open(BytesIO(content), formats=list(IMAGE_TYPES)) as image:
            media_type = IMAGE_TYPES.get(image.format or "")
            if (
                media_type is None
                or image.width * image.height > MAX_IMAGE_PIXELS
                or getattr(image, "is_animated", False)
            ):
                raise InvalidResourceImage
            image.load()
    except (
        Base64Error,
        ValueError,
        OSError,
        SyntaxError,
        Image.DecompressionBombError,
    ):
        raise InvalidResourceImage from None
    return ResourceImage(content, media_type)
