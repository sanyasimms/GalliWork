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

    @property
    def sqlalchemy_url(self) -> str:
        """DATABASE_URL normalized for SQLAlchemy + psycopg 3.

        Neon (and most hosted Postgres) hands out bare
        ``postgresql://`` URLs, which SQLAlchemy would resolve to the
        psycopg2 dialect — not installed here. Rewrite to the psycopg 3
        dialect and enforce SSL for Neon hosts.
        """
        url = self.DATABASE_URL
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                url = "postgresql+psycopg://" + url[len(prefix):]
                break
        if "neon.tech" in url and "sslmode" not in url:
            sep = "&" if "?" in url else "?"
            url += f"{sep}sslmode=require"
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
