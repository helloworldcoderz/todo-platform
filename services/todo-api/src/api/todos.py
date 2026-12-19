import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.dependencies.current_user import CurrentUser, get_current_user
from src.repositories.todo_repository import (
    create_todo,
    delete_todo,
    get_todo,
    list_todos,
    update_todo,
)
from src.schemas.problem import Problem
from src.schemas.todo import (
    TodoCreate,
    TodoListParams,
    TodoListResponse,
    TodoResponse,
    TodoUpdate,
)

router = APIRouter(prefix="/v1/todos", tags=["todos"])
PROBLEM_RESPONSE = {"model": Problem, "description": "RFC 7807 problem details"}
AUTH_RESPONSES: dict[int | str, dict[str, Any]] = {
    401: {
        "model": Problem,
        "description": "RFC 7807 problem details",
        "headers": {
            "WWW-Authenticate": {
                "description": "Bearer authentication challenge",
                "schema": {"type": "string"},
            },
        },
    },
    403: {"model": Problem, "description": "RFC 7807 problem details"},
    503: {"model": Problem, "description": "RFC 7807 problem details"},
}


@router.post(
    "",
    response_model=TodoResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a todo",
    responses={
        **AUTH_RESPONSES,
        201: {"description": "Todo created"},
        422: PROBLEM_RESPONSE,
    },
)
async def create_todo_endpoint(
    data: TodoCreate,
    session: Annotated[AsyncSession, Depends(get_session)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> TodoResponse:
    return TodoResponse.model_validate(
        await create_todo(session, owner_id=current_user.id, data=data)
    )


@router.get(
    "/{todoId}",
    response_model=TodoResponse,
    summary="Get an owned todo",
    responses={
        **AUTH_RESPONSES,
        200: {"description": "Todo found"},
        404: PROBLEM_RESPONSE,
        422: PROBLEM_RESPONSE,
    },
)
async def get_todo_endpoint(
    todoId: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_session)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> TodoResponse:
    todo = await get_todo(session, todo_id=todoId, owner_id=current_user.id)
    if todo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Todo not found",
        )
    return TodoResponse.model_validate(todo)


@router.get(
    "",
    response_model=TodoListResponse,
    summary="List owned todos",
    responses={
        **AUTH_RESPONSES,
        200: {"description": "Matching todos"},
        422: PROBLEM_RESPONSE,
    },
)
async def list_todos_endpoint(
    params: Annotated[TodoListParams, Query()],
    session: Annotated[AsyncSession, Depends(get_session)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> TodoListResponse:
    todos, total = await list_todos(session, owner_id=current_user.id, params=params)
    return TodoListResponse(
        items=[TodoResponse.model_validate(todo) for todo in todos],
        offset=params.offset,
        limit=params.limit,
        total=total,
    )


@router.patch(
    "/{todoId}",
    response_model=TodoResponse,
    summary="Partially update an owned todo",
    responses={
        **AUTH_RESPONSES,
        200: {"description": "Todo updated"},
        404: PROBLEM_RESPONSE,
        422: PROBLEM_RESPONSE,
    },
)
async def update_todo_endpoint(
    todoId: uuid.UUID,
    data: TodoUpdate,
    session: Annotated[AsyncSession, Depends(get_session)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> TodoResponse:
    todo = await update_todo(
        session,
        todo_id=todoId,
        owner_id=current_user.id,
        data=data,
    )
    if todo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Todo not found",
        )
    return TodoResponse.model_validate(todo)


@router.delete(
    "/{todoId}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Permanently delete an owned todo",
    responses={
        **AUTH_RESPONSES,
        204: {"description": "Todo deleted"},
        404: PROBLEM_RESPONSE,
        422: PROBLEM_RESPONSE,
    },
)
async def delete_todo_endpoint(
    todoId: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_session)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> None:
    deleted = await delete_todo(session, todo_id=todoId, owner_id=current_user.id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Todo not found",
        )
