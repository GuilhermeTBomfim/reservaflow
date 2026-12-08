from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"


app = FastAPI(title="ReservaFlow")


@app.get("/health", tags=["Ambiente"])
async def health() -> HealthResponse:
    return HealthResponse()
