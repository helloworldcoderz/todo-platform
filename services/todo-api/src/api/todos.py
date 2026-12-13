import uuid
from typing import Annotated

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
from src.schemas.todo import (
    TodoCreate,
    TodoListParams,
    TodoListResponse,
    TodoResponse,
    TodoUpdate,
)

router = APIRouter(prefix="/v1/todos", tags=["todos"])


@router.post("", response_model=TodoResponse, status_code=status.HTTP_201_CREATED)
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
    responses={404: {"description": "Todo not found"}},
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


@router.get("", response_model=TodoListResponse)
async def list_todos_endpoint(
    params: Annotated[TodoListParams, Query()],
    session: Annotated[AsyncSession, Depends(get_session)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> TodoListResponse:
    todos = await list_todos(session, owner_id=current_user.id, params=params)
    return TodoListResponse(
        items=[TodoResponse.model_validate(todo) for todo in todos],
        offset=params.offset,
        limit=params.limit,
    )


@router.patch(
    "/{todoId}",
    response_model=TodoResponse,
    responses={404: {"description": "Todo not found"}},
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
    responses={404: {"description": "Todo not found"}},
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
