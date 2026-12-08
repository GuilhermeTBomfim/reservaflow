import logging
from email.message import EmailMessage
from functools import lru_cache
from smtplib import SMTP, SMTP_SSL, SMTPException
from ssl import create_default_context
from typing import Literal, Protocol, Self
from urllib.parse import urlencode

from jinja2 import Environment, PackageLoader, StrictUndefined, select_autoescape
from pydantic import EmailStr, HttpUrl, PositiveInt, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)


class RecoverySettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="RESERVAFLOW_", hide_input_in_errors=True, env_ignore_empty=True
    )

    public_url: HttpUrl = HttpUrl("http://127.0.0.1:5173")
    smtp_host: str = "127.0.0.1"
    smtp_port: PositiveInt = 1025
    smtp_from: EmailStr = "no-reply@reservaflow.example.org"
    smtp_security: Literal["plain", "starttls", "tls"] = "plain"
    smtp_username: str | None = None
    smtp_password: SecretStr | None = None

    @model_validator(mode="after")
    def validate_configuration(self) -> Self:
        url = self.public_url
        if (
            url.username
            or url.password
            or url.path != "/"
            or url.query is not None
            or url.fragment is not None
        ):
            raise ValueError("A URL pública deve conter somente a origem da interface.")
        if bool(self.smtp_username) != bool(self.smtp_password):
            raise ValueError("Configure usuário e senha SMTP juntos.")
        if self.smtp_username and self.smtp_security == "plain":
            raise ValueError("A autenticação SMTP exige uma conexão TLS.")
        return self


@lru_cache
def recovery_settings() -> RecoverySettings:
    return RecoverySettings()


class EmailSender(Protocol):
    def send(self, message: EmailMessage) -> None: ...


class SMTPEmailSender:
    def __init__(self, settings: RecoverySettings) -> None:
        self.settings = settings

    def send(self, message: EmailMessage) -> None:
        config = self.settings
        if config.smtp_security == "tls":
            client: SMTP = SMTP_SSL(
                config.smtp_host,
                config.smtp_port,
                timeout=10,
                context=create_default_context(),
            )
        else:
            client = SMTP(config.smtp_host, config.smtp_port, timeout=10)
        with client:
            if config.smtp_security == "starttls":
                client.starttls(context=create_default_context())
            if config.smtp_username and config.smtp_password:
                client.login(
                    config.smtp_username, config.smtp_password.get_secret_value()
                )
            client.send_message(message)


templates = Environment(
    loader=PackageLoader("app.auth", "templates"),
    autoescape=select_autoescape(),
    undefined=StrictUndefined,
)


def send_reset_email(
    sender: EmailSender, config: RecoverySettings, recipient: str, token: str
) -> None:
    fragment = urlencode({"token": token})
    link = f"{config.public_url}redefinir-senha#{fragment}"
    message = EmailMessage()
    message["Subject"] = "Redefinição de senha do ReservaFlow"
    message["From"] = config.smtp_from
    message["To"] = recipient
    message.set_content(templates.get_template("password_reset.txt").render(link=link))
    message.add_alternative(
        templates.get_template("password_reset.html").render(link=link), subtype="html"
    )
    try:
        sender.send(message)
    except (OSError, SMTPException):
        logger.warning("Não foi possível entregar a mensagem de recuperação de senha.")
