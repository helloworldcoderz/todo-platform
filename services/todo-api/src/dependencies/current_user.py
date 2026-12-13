import uuid
from dataclasses import dataclass


@dataclass(frozen=True)
class CurrentUser:
    id: uuid.UUID


def get_current_user() -> CurrentUser:
    return CurrentUser(id=uuid.UUID("00000000-0000-0000-0000-000000000001"))
