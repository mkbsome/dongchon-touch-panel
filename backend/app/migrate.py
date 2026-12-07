"""
기존 현장 DB(dongchon.db)를 새 판에 맞춘다. 여러 번 돌려도 같은 결과가 나온다.

- batches 에 batch_code, material_codes 칸 추가
- 번호가 없는 기존 배치에 B-YYYYMMDD-조번호-순번 을 시작 시각 순으로 붙임
- 진행 중인 기존 배치는 중앙 PC 가 모르므로 batch_started 를 보관함에 넣음
"""
from sqlalchemy import inspect, text

from app import batch_events
from app.database import SessionLocal, engine
from app.models import Batch, BatchStatus

NEW_COLUMNS = {
    "batch_code": "VARCHAR(32)",
    "material_codes": "TEXT",
}


def run() -> None:
    existing = {c["name"] for c in inspect(engine).get_columns("batches")}
    with engine.begin() as conn:
        for name, ddl in NEW_COLUMNS.items():
            if name not in existing:
                conn.execute(text(f"ALTER TABLE batches ADD COLUMN {name} {ddl}"))
                print(f"[migrate] batches.{name} added")

    db = SessionLocal()
    try:
        missing = (db.query(Batch).filter(Batch.batch_code.is_(None))
                   .order_by(Batch.start_time.asc(), Batch.id.asc()).all())
        for b in missing:
            b.batch_code = batch_events.next_batch_code(
                db, batch_events.tank_no(db, b), b.start_time, exclude_id=b.id)
            db.flush()
        if missing:
            print(f"[migrate] batch_code assigned to {len(missing)} batches")

        for b in db.query(Batch).filter(Batch.status == BatchStatus.ACTIVE.value).all():
            batch_events.enqueue_started(db, b)
        db.commit()
    finally:
        db.close()
