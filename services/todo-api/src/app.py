from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from .api.todos import router as todos_router
from .database import session_factory
from .logging_config import configure_logging

configure_logging()


class TodoAPI(FastAPI):
    def openapi(self) -> dict[str, Any]:
        if self.openapi_schema is not None:
            return self.openapi_schema

        schema = get_openapi(
            title=self.title,
            version=self.version,
            routes=self.routes,
        )
        for path, path_item in schema["paths"].items():
            problem_statuses: tuple[str, ...] = ("400", "401", "403", "404", "422")
            if path.startswith("/v1/todos"):
                problem_statuses = (*problem_statuses, "503")
            for operation in path_item.values():
                if not isinstance(operation, dict):
                    continue
                for status_code in problem_statuses:
                    response = operation.get("responses", {}).get(status_code)
                    if response is not None:
                        response["description"] = "RFC 7807 problem details"
                        response["content"] = {
                            "application/problem+json": {
                                "schema": {"$ref": "#/components/schemas/Problem"}
                            }
                        }

        components = schema.get("components", {}).get("schemas", {})
        components.pop("HTTPValidationError", None)
        components.pop("ValidationError", None)
        self.openapi_schema = schema
        return schema


app = TodoAPI(title="Todo API", version="1.0.0")
app.include_router(todos_router)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        media_type="application/problem+json",
        content={
            "type": "about:blank",
            "title": "Request validation failed",
            "status": 422,
            "detail": str(exc),
            "instance": str(request.url.path),
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    title = str(exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        media_type="application/problem+json",
        content={
            "type": "about:blank",
            "title": title,
            "status": exc.status_code,
            "detail": title,
        },
        headers=exc.headers,
    )


@app.get("/health/live", summary="Health live")
async def health_live() -> dict[str, str]:
    return {"status": "alive"}


@app.get(
    "/health/ready",
    summary="Health ready",
    responses={503: {"description": "Database unavailable"}},
)
async def health_ready() -> JSONResponse:
    try:
        async with session_factory() as session:
            await session.execute(text("SELECT 1"))
        return JSONResponse(status_code=200, content={"status": "ready"})
    except SQLAlchemyError:
        return JSONResponse(status_code=503, content={"status": "not_ready"})
