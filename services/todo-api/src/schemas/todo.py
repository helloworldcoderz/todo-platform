import uuid
from datetime import datetime
from enum import StrEnum
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    WithJsonSchema,
    field_validator,
    model_validator,
)

from src.models.todo import TodoStatus


class TodoSort(StrEnum):
    CREATED_AT = "created_at"
    UPDATED_AT = "updated_at"
    TITLE = "title"
    STATUS = "status"


class SortOrder(StrEnum):
    ASC = "asc"
    DESC = "desc"


class TodoCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=50)
    description: str = Field(min_length=1, max_length=100)
    status: TodoStatus = TodoStatus.TODO

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("title must not be blank")
        if len(value) > 50:
            raise ValueError("title must not exceed 50 characters")
        return value

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("description must not be blank")
        if len(value) > 100:
            raise ValueError("description must not exceed 100 characters")
        return value


class TodoUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", json_schema_extra={"minProperties": 1})

    title: Annotated[
        str | None,
        WithJsonSchema({"type": "string", "minLength": 1, "maxLength": 50}),
    ] = Field(default=None, min_length=1, max_length=50)
    description: Annotated[
        str | None,
        WithJsonSchema({"type": "string", "minLength": 1, "maxLength": 100}),
    ] = Field(default=None, min_length=1, max_length=100)
    status: Annotated[
        TodoStatus | None,
        WithJsonSchema({"type": "string", "enum": [status.value for status in TodoStatus]}),
    ] = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("title must not be null")
        if not value.strip():
            raise ValueError("title must not be blank")
        return value

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("description must not be null")
        if not value.strip():
            raise ValueError("description must not be blank")
        return value

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: TodoStatus | None) -> TodoStatus:
        if value is None:
            raise ValueError("status must not be null")
        return value

    @model_validator(mode="after")
    def validate_non_empty_update(self) -> "TodoUpdate":
        if not self.model_fields_set:
            raise ValueError("at least one field must be provided")
        return self


class TodoListParams(BaseModel):
    status: Annotated[
        TodoStatus | None,
        WithJsonSchema({"type": "string", "enum": [status.value for status in TodoStatus]}),
    ] = None
    search: str | None = None
    sort: TodoSort = TodoSort.CREATED_AT
    order: SortOrder = SortOrder.DESC
    offset: int = Field(default=0, ge=0)
    limit: int = Field(default=10, ge=1, le=10)


class TodoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")

    id: uuid.UUID
    owner_id: uuid.UUID
    title: str
    description: str
    status: TodoStatus
    created_at: datetime
    updated_at: datetime


class TodoListResponse(BaseModel):
    items: list[TodoResponse]
    offset: int = Field(ge=0)
    limit: int = Field(ge=1, le=10)
    total: int = Field(ge=0)
