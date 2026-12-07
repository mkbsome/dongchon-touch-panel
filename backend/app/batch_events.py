"""
배치 번호 (4-2 D) 와 중앙 PC 로 보내는 이벤트 내용 (4-2 E)

배치 번호: B-YYYYMMDD-조번호-순번 (조번호 한 자리, 순번 두 자리). 예 B-20261207-3-01
event_id : panel-<배치번호>-<kind>-<순번>. 다시 보내도 같은 값
"""
import json
from datetime import datetime
from typing import Optional

from sqlalchemy.orm import Session

from app import clock, outbox
from app.models import Batch, Measurement, Tank, WashRecord


def tank_no(db: Session, batch: Batch) -> int:
    tank = db.query(Tank).filter(Tank.id == batch.tank_id).first()
    return tank.tank_number if tank else batch.tank_id


def next_batch_code(db: Session, tank_number: int, start: datetime,
                    exclude_id: Optional[int] = None) -> str:
    prefix = f"B-{start:%Y%m%d}-{tank_number}-"
    q = db.query(Batch.batch_code).filter(Batch.batch_code.like(f"{prefix}%"))
    if exclude_id is not None:
        q = q.filter(Batch.id != exclude_id)
    seqs = []
    for (code,) in q.all():
        try:
            seqs.append(int(code.rsplit("-", 1)[1]))
        except (ValueError, IndexError, AttributeError):
            continue
    return f"{prefix}{(max(seqs) + 1 if seqs else 1):02d}"


def material_codes(batch: Batch) -> list[str]:
    try:
        codes = json.loads(batch.material_codes or "[]")
        return [str(c) for c in codes] if isinstance(codes, list) else []
    except ValueError:
        return []


def season_of_month(month: int) -> str:
    if 3 <= month <= 5:
        return "봄"
    if 6 <= month <= 8:
        return "여름"
    if 9 <= month <= 11:
        return "가을"
    return "겨울"


def enqueue_started(db: Session, batch: Batch) -> None:
    outbox.enqueue(db, "batch_started", batch.batch_code, 1, {
        "batch_code": batch.batch_code,
        "tank_no": tank_no(db, batch),
        "material_codes": material_codes(batch),
        "variety": batch.cultivar,
        "avg_weight_kg": batch.avg_weight,
        "hardness": batch.firmness,
        "leaf_thickness": batch.leaf_thickness,
        "size": batch.cabbage_size,
        "input_qty": batch.total_quantity,
        "indoor_temp": batch.room_temp,
        "outdoor_temp": batch.outdoor_temp,
        "season": batch.season,
        "init_salinity": batch.initial_salinity,
        "water_temp": batch.initial_water_temp,
    }, occurred_at=clock.to_iso(batch.start_time))


def enqueue_ended(db: Session, batch: Batch) -> None:
    """배출 시작. 시각은 누른 순간 (batch.end_time)"""
    outbox.enqueue(db, "batch_ended", batch.batch_code, 1, {
        "batch_code": batch.batch_code,
        "tank_no": tank_no(db, batch),
    }, occurred_at=clock.to_iso(batch.end_time))


def enqueue_measure(db: Session, batch: Batch, m: Measurement) -> None:
    seq = db.query(Measurement).filter(Measurement.batch_id == batch.id,
                                       Measurement.id <= m.id).count()
    outbox.enqueue(db, "batch_measure", batch.batch_code, seq, {
        "batch_code": batch.batch_code,
        "top_salinity": m.salinity_top,
        "bottom_salinity": m.salinity_bottom,
        "water_temp": m.water_temp,
        # 웃소금을 넣었으면 kg, 넣지 않았으면 0
        "salt_added": (m.added_salt_amount or 0) if m.added_salt else 0,
    }, occurred_at=clock.to_iso(m.timestamp))


def enqueue_wash(db: Session, batch: Batch, w: WashRecord) -> None:
    seq = db.query(WashRecord).filter(WashRecord.batch_id == batch.id,
                                      WashRecord.id <= w.id).count()
    if w.salinity_avg is not None:
        salinity = w.salinity_avg
    else:
        salinity = w.salinity_top if w.salinity_top is not None else w.salinity_bottom
    outbox.enqueue(db, "batch_wash", batch.batch_code, seq, {
        "batch_code": batch.batch_code,
        "round": w.wash_cycle,
        "salinity": salinity,
        "water_temp": w.water_temp,
    }, occurred_at=clock.to_iso(w.timestamp))


def enqueue_result(db: Session, batch: Batch) -> None:
    outbox.enqueue(db, "batch_result", batch.batch_code, 1, {
        "batch_code": batch.batch_code,
        "final_salinity": batch.final_cabbage_salinity,
        "bend_score": batch.bend_test,
        "output_qty": batch.output_quantity,
        "grade": batch.quality_grade,
        "memo": batch.notes,
    })
