from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "GalliWork API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    # PostgreSQL via psycopg 3 — never hardcode credentials.
    DATABASE_URL: str = "postgresql+psycopg://postgres:change-me@localhost:5433/galliwork"

    # Comma-separated browser origins allowed to call the API (local dev).
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:5174"

    # Reserved for JWT auth in a later phase.
    JWT_SECRET_KEY: str = "change-me"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
