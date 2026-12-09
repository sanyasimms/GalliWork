import uuid
from dataclasses import dataclass

from app.database import DatabaseConnection
from app.models import Review

REVIEW_QUERY = """
    SELECT
        r.*,
        customer.name AS customer_name
    FROM reviews AS r
    JOIN users AS customer ON customer.id = r.customer_id
"""


@dataclass(frozen=True)
class WorkerReviewStats:
    rating_average: float
    rating_count: int
    vouch_count: int


def create_review(
    connection: DatabaseConnection,
    *,
    job_order_id: uuid.UUID,
    customer_id: uuid.UUID,
    worker_id: uuid.UUID,
    rating: int,
    comment: str | None,
    is_neighbor_vouch: bool,
) -> Review | None:
    review_id = uuid.uuid4()
    with connection:
        cursor = connection.execute(
            """
            INSERT INTO reviews (
                id, job_order_id, customer_id, worker_id, rating, comment,
                is_neighbor_vouch
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(job_order_id) DO NOTHING
            """,
            (
                str(review_id),
                str(job_order_id),
                str(customer_id),
                str(worker_id),
                rating,
                comment,
                int(is_neighbor_vouch),
            ),
        )
    if cursor.rowcount == 0:
        return None
    return get_review_by_order(connection, job_order_id)


def get_review_by_order(
    connection: DatabaseConnection,
    job_order_id: uuid.UUID,
) -> Review | None:
    row = connection.execute(
        REVIEW_QUERY + " WHERE r.job_order_id = ?",
        (str(job_order_id),),
    ).fetchone()
    return Review.from_row(row) if row is not None else None


def list_worker_reviews(
    connection: DatabaseConnection,
    *,
    worker_id: uuid.UUID,
    limit: int,
    offset: int,
) -> list[Review]:
    rows = connection.execute(
        REVIEW_QUERY
        + """
        WHERE r.worker_id = ?
        ORDER BY r.created_at DESC, r.id
        LIMIT ? OFFSET ?
        """,
        (str(worker_id), limit, offset),
    ).fetchall()
    return [Review.from_row(row) for row in rows]


def get_worker_review_stats(
    connection: DatabaseConnection,
    worker_id: uuid.UUID,
) -> WorkerReviewStats:
    row = connection.execute(
        """
        SELECT
            COALESCE(AVG(rating), 0) AS rating_average,
            COUNT(*) AS rating_count,
            COALESCE(SUM(is_neighbor_vouch), 0) AS vouch_count
        FROM reviews
        WHERE worker_id = ?
        """,
        (str(worker_id),),
    ).fetchone()
    return WorkerReviewStats(
        rating_average=round(row["rating_average"], 2),
        rating_count=row["rating_count"],
        vouch_count=row["vouch_count"],
    )
