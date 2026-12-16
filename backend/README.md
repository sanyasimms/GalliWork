# GalliWork Backend

FastAPI + SQLAlchemy 2.0 + PostgreSQL + Alembic backend for the GalliWork
React frontend (which lives in the repository root).

## Stack

- **FastAPI** — HTTP API, auto docs at `/docs`
- **SQLAlchemy 2.0** — ORM (`app/db/`)
- **Alembic** — database migrations (`backend/alembic/`)
- **Pydantic / pydantic-settings** — validation + env config (`app/core/config.py`)
- **PostgreSQL** via **psycopg 3**
- JWT + password hashing deps are pinned for a later auth phase — not used yet

## Setup

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # then edit .env with your real DB credentials
```

## Run

```bash
uvicorn app.main:app --reload --port 8000
```

- API: http://localhost:8000
- Health: http://localhost:8000/health
- Docs (Swagger): http://localhost:8000/docs

## Database

1. Install PostgreSQL locally (or use a hosted instance).
2. Create a database, e.g. `createdb galliwork`.
3. Put the connection string in `.env` as `DATABASE_URL`
   (format: `postgresql+psycopg://USER:PASSWORD@HOST:5432/DBNAME`).
4. Once models exist, generate & run migrations:

   ```bash
   alembic revision --autogenerate -m "initial tables"
   alembic upgrade head
   ```

Until `DATABASE_URL` points at a live database, the API still serves
`/`, `/health` and `/docs` — only DB-backed endpoints will fail.

## Project layout

```
backend/
  app/
    main.py          # FastAPI app, CORS, / and /health
    core/config.py   # pydantic-settings env config
    db/              # Base, engine, session dependency
    models/          # ORM models (added per phase)
    schemas/         # Pydantic request/response schemas
    api/             # Route modules (added per phase)
    services/        # Business logic (added per phase)
  alembic/           # Migration environment + versions
  requirements.txt
  .env.example
```
