from contextlib import closing

from app.database import connect, create_db_and_tables
from app.services.subscriptions import process_due_subscriptions


def main() -> None:
    create_db_and_tables()
    with closing(connect()) as connection:
        result = process_due_subscriptions(connection)
    print(
        "Subscription scheduler completed: "
        f"{result.generated_orders} orders generated, "
        f"{result.skipped_cycles} cycles skipped."
    )


if __name__ == "__main__":
    main()
