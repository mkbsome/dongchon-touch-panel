"""패널 화면이 쓰는 중앙 PC 관련 정보: 연결 · 시계 상태, 입고분, 이절 LOT, 주소 설정"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import ccs_cache, ccs_client, ccs_worker, clock, outbox
from app.config import settings
from app.database import get_db

router = APIRouter(prefix="/api/panel", tags=["panel"])


class CcsUrlUpdate(BaseModel):
    ccs_url: str


@router.get("/status")
def get_status(db: Session = Depends(get_db)):
    snap = ccs_cache.snapshot()
    offset = clock.offset_seconds()
    return {
        "ccs_url": ccs_client.get_ccs_url(),
        "online": snap["online"],
        "last_ok_at": snap["last_ok_at"],
        "last_error": snap["last_error"],
        "clock_offset_sec": offset,
        "clock_measured_at": clock.measured_at(),
        "clock_warn": abs(offset) > settings.clock_warn_sec,
        "clock_warn_sec": settings.clock_warn_sec,
        "now": clock.to_iso(clock.now_kst()),
        "events": outbox.counts(db),
        "rejected_recent": outbox.recent_rejected(db),
    }


@router.get("/materials")
def get_materials():
    snap = ccs_cache.snapshot()
    items = sorted(snap["materials"], key=lambda m: str(m.get("received_date") or ""), reverse=True)
    return {"items": items, "fetched_at": snap["materials_at"], "online": snap["online"]}


@router.get("/tank-lots")
def get_tank_lots():
    snap = ccs_cache.snapshot()
    by_tank = {}
    for t in snap["tank_lots"]:
        try:
            by_tank[int(t.get("tank_no"))] = t.get("lots") or []
        except (TypeError, ValueError):
            continue
    return {"tanks": by_tank, "fetched_at": snap["tank_lots_at"], "online": snap["online"]}


@router.put("/settings")
def put_settings(body: CcsUrlUpdate):
    try:
        url = ccs_client.set_ccs_url(body.ccs_url)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    ccs_worker.refresh_now()
    return {"ccs_url": url}


@router.post("/sync")
def sync_now():
    """설정 화면의 「지금 보내기」: 시계 · 목록을 다시 받고 미전송 이벤트를 보낸다."""
    ccs_cache.refresh()
    return outbox.flush()
