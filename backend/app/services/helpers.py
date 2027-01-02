"""Shared helpers for service-layer update logic."""


def clean_update_data(model, changes: dict) -> dict:
    """Drop explicit ``null`` values for NOT NULL columns.

    PATCH bodies legitimately send null to *clear* optional fields, but
    JSON null on a required column would otherwise reach the DB and
    surface as an IntegrityError 500. Required fields keep their old
    value instead.
    """
    cols = model.__table__.columns
    return {
        k: v
        for k, v in changes.items()
        if not (v is None and k in cols and not cols[k].nullable)
    }
