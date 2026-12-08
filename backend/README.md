# GalliWork API

## Run locally

From this directory, create and activate a virtual environment, then install the development dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
```

Start the development server:

```powershell
python -m uvicorn app.main:app --reload
```

The health endpoint is available at `http://127.0.0.1:8000/health`. Interactive API documentation is at `http://127.0.0.1:8000/docs`.

## Database

The API creates a local SQLite database at `galliwork.db` when it starts. Set `DATABASE_PATH` to change the database file location. SQLite provides a zero-extra-dependency development database; PostgreSQL/MySQL support is planned for a later persistence adapter.

The initial `users` table stores a unique phone number, a `CUSTOMER` or `WORKER` role, optional locality and gate instructions, and a generated UUID and creation timestamp. Database access is separated into models and repositories.

## Run tests

```powershell
python -m unittest discover -s tests -v
```
