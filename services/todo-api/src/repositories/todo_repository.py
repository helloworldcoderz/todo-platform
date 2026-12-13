import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.todo import Todo
from src.schemas.todo import TodoCreate


async def create_todo(
    session: AsyncSession,
    *,
    owner_id: uuid.UUID,
    data: TodoCreate,
) -> Todo:
    todo = Todo(
        owner_id=owner_id,
        title=data.title,
        description=data.description,
        status=data.status,
    )
    session.add(todo)
    await session.commit()
    await session.refresh(todo)
    return todo


async def get_todo(
    session: AsyncSession,
    *,
    todo_id: uuid.UUID,
    owner_id: uuid.UUID,
) -> Todo | None:
    result = await session.execute(
        select(Todo).where(Todo.id == todo_id, Todo.owner_id == owner_id)
    )
    return result.scalar_one_or_none()
