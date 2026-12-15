import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import String, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.todo import Todo
from src.schemas.todo import SortOrder, TodoCreate, TodoListParams, TodoSort, TodoUpdate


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


async def list_todos(
    session: AsyncSession,
    *,
    owner_id: uuid.UUID,
    params: TodoListParams,
) -> tuple[list[Todo], int]:
    filters = [Todo.owner_id == owner_id]
    if params.status is not None:
        filters.append(Todo.status == params.status)
    if params.search:
        filters.append(Todo.title.icontains(params.search, autoescape=True))

    count_statement = select(func.count()).select_from(Todo).where(*filters)
    total = (await session.execute(count_statement)).scalar_one()

    sort_columns = {
        TodoSort.CREATED_AT: Todo.created_at,
        TodoSort.UPDATED_AT: Todo.updated_at,
        TodoSort.TITLE: func.lower(Todo.title),
        TodoSort.STATUS: cast(Todo.status, String),
    }
    sort_column = sort_columns[params.sort]
    ordering = sort_column.asc() if params.order is SortOrder.ASC else sort_column.desc()
    statement = (
        select(Todo)
        .where(*filters)
        .order_by(ordering, Todo.id.asc())
        .offset(params.offset)
        .limit(params.limit)
    )
    result = await session.execute(statement)
    return list(result.scalars().all()), total


async def update_todo(
    session: AsyncSession,
    *,
    todo_id: uuid.UUID,
    owner_id: uuid.UUID,
    data: TodoUpdate,
) -> Todo | None:
    result = await session.execute(
        select(Todo).where(Todo.id == todo_id, Todo.owner_id == owner_id).with_for_update()
    )
    todo = result.scalar_one_or_none()
    if todo is None:
        return None

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(todo, field, value)
    todo.updated_at = max(datetime.now(UTC), todo.updated_at + timedelta(microseconds=1))
    await session.commit()
    await session.refresh(todo)
    return todo


async def delete_todo(
    session: AsyncSession,
    *,
    todo_id: uuid.UUID,
    owner_id: uuid.UUID,
) -> bool:
    result = await session.execute(
        select(Todo).where(Todo.id == todo_id, Todo.owner_id == owner_id).with_for_update()
    )
    todo = result.scalar_one_or_none()
    if todo is None:
        return False

    await session.delete(todo)
    await session.commit()
    return True
