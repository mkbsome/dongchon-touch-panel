"""
중앙 PC 로 보낼 이벤트 보관함 (4-2 E)

화면에서 저장할 때 로컬 DB 와 같은 트랜잭션으로 이벤트를 넣고, 워커가 중앙 PC 로 보낸다.
보내지 못한 이벤트는 pending 으로 남아 다음 주기에 같은 event_id 로 다시 나간다.
중앙 PC 가 duplicate 로 답해도 이미 받은 것이므로 sent 로 본다.
"""
import json
import threading
from typing import Optional

from sqlalchemy import Column, DateTime, Integer, String, Text
from sqlalchemy.orm import Session

from app import ccs_client, clock
from app.database import Base, SessionLocal

SEND_BATCH_SIZE = 50
_send_lock = threading.Lock()


class OutboxEvent(Base):
    __tablename__ = "event_outbox"

    seq = Column(Integer, primary_key=True, autoincrement=True)  # 보낸 순서
    event_id = Column(String(120), unique=True, nullable=False, index=True)
    kind = Column(String(40), nullable=False)
    occurred_at = Column(String(40), nullable=False)  # ISO8601+09:00
    data = Column(Text, nullable=False)                # JSON
    status = Column(String(20), default="pending", index=True)  # pending | sent | rejected
    attempts = Column(Integer, default=0)
    last_error = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False)
    sent_at = Column(DateTime, nullable=True)


def make_event_id(batch_code: str, kind: str, seq: int) -> str:
    return f"panel-{batch_code}-{kind}-{seq}"


def enqueue(db: Session, kind: str, batch_code: str, seq: int, data: dict,
            occurred_at: Optional[str] = None) -> OutboxEvent:
    """이벤트를 넣는다. commit 은 부르는 쪽이 로컬 저장과 함께 한다.
    같은 event_id 가 이미 있으면 새로 넣지 않는다."""
    event_id = make_event_id(batch_code, kind, seq)
    existing = db.query(OutboxEvent).filter(OutboxEvent.event_id == event_id).first()
    if existing:
        return existing
    ev = OutboxEvent(
        event_id=event_id,
        kind=kind,
        occurred_at=occurred_at or clock.to_iso(clock.now_kst()),
        data=json.dumps(data, ensure_ascii=False),
        status="pending",
        attempts=0,
        created_at=clock.now_kst(),
    )
    db.add(ev)
    return ev


def counts(db: Session) -> dict:
    out = {"pending": 0, "sent": 0, "rejected": 0}
    for status in out:
        out[status] = db.query(OutboxEvent).filter(OutboxEvent.status == status).count()
    return out


def recent_rejected(db: Session, limit: int = 5) -> list[dict]:
    rows = (db.query(OutboxEvent).filter(OutboxEvent.status == "rejected")
            .order_by(OutboxEvent.seq.desc()).limit(limit).all())
    return [{"event_id": r.event_id, "reason": r.last_error} for r in rows]


def flush() -> dict:
    """pending 이벤트를 오래된 순으로 보낸다. 중앙 PC 에 닿지 않으면 그대로 둔다."""
    if not _send_lock.acquire(blocking=False):
        return {"sent": 0, "rejected": 0, "error": "busy"}
    db = SessionLocal()
    sent = rejected = 0
    try:
        while True:
            rows = (db.query(OutboxEvent).filter(OutboxEvent.status == "pending")
                    .order_by(OutboxEvent.seq.asc()).limit(SEND_BATCH_SIZE).all())
            if not rows:
                return {"sent": sent, "rejected": rejected, "error": None}
            payload = {"events": [
                {"event_id": r.event_id, "kind": r.kind, "occurred_at": r.occurred_at,
                 "data": json.loads(r.data)} for r in rows
            ]}
            try:
                res = ccs_client.request("POST", "/panel/events", payload)
            except ccs_client.CcsError as e:
                for r in rows:
                    r.attempts = (r.attempts or 0) + 1
                    r.last_error = str(e)[:500]
                db.commit()
                return {"sent": sent, "rejected": rejected, "error": str(e)}

            by_id = {r.event_id: r for r in rows}
            answered = 0
            for item in (res or {}).get("results", []):
                r = by_id.get(item.get("event_id"))
                if r is None:
                    continue
                answered += 1
                r.attempts = (r.attempts or 0) + 1
                status = item.get("status")
                if status in ("accepted", "duplicate"):
                    r.status = "sent"
                    r.sent_at = clock.now_kst()
                    r.last_error = None
                    sent += 1
                elif status == "rejected":
                    r.status = "rejected"
                    r.last_error = str(item.get("reason") or "rejected")[:500]
                    rejected += 1
            db.commit()
            if answered == 0:
                # 답이 없는 이벤트는 다음 주기에 다시 보낸다. 같은 묶음을 바로 되풀이하지 않는다.
                return {"sent": sent, "rejected": rejected, "error": "no results"}
    finally:
        db.close()
        _send_lock.release()
