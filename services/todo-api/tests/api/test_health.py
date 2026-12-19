from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from src.app import app

client = TestClient(app)


def test_health_live() -> None:
    assert "authorization" not in client.headers
    response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json() == {"status": "alive"}


def test_health_ready(monkeypatch) -> None:
    assert "authorization" not in client.headers

    class ReadySession:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, traceback):
            return False

        async def execute(self, statement):
            return None

    monkeypatch.setattr("src.app.session_factory", lambda: ReadySession())
    response = client.get("/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_health_ready_database_unavailable(monkeypatch) -> None:
    assert "authorization" not in client.headers

    class BrokenSession:
        async def __aenter__(self):
            raise OperationalError("SELECT 1", {}, Exception("database unavailable"))

        async def __aexit__(self, exc_type, exc, traceback):
            return False

    monkeypatch.setattr("src.app.session_factory", lambda: BrokenSession())
    response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json() == {"status": "not_ready"}
