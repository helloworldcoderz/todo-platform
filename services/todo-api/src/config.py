from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="TODO_API_", env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://todo:todo@127.0.0.1:5433/todo"


settings = Settings()
