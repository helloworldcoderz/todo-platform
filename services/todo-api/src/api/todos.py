import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.dependencies.current_user import CurrentUser, get_current_user
from src.repositories.todo_repository import create_todo, get_todo
from src.schemas.todo import TodoCreate, TodoResponse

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
