"""
패널 시계 보정 (4-2 F)

이벤트 시각은 패널 시계로 찍되, 중앙 PC 의 GET /time 과 차이를 주기적으로 재서 더한다.
중앙 PC 에 닿지 않으면 마지막으로 잰 차이를 그대로 쓴다.
"""
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Optional

KST = timezone(timedelta(hours=9))

_lock = threading.Lock()
_offset_sec: float = 0.0          # 중앙 PC 시각 - 패널 시각
_measured_at: Optional[float] = None  # 마지막으로 잰 때 (패널 epoch 초)


def offset_seconds() -> float:
    with _lock:
        return _offset_sec


def measured_at() -> Optional[str]:
    with _lock:
        if _measured_at is None:
            return None
        return datetime.fromtimestamp(_measured_at, KST).isoformat(timespec="seconds")


def now_aware() -> datetime:
    """보정한 현재 시각 (KST, 시간대 포함)"""
    return datetime.now(KST) + timedelta(seconds=offset_seconds())


def now_kst() -> datetime:
    """보정한 현재 시각 (KST, 시간대 없음). 로컬 DB 에 쓰는 형식"""
    return now_aware().replace(tzinfo=None)


def to_iso(dt: datetime) -> str:
    """DB 의 시간대 없는 KST 시각을 ISO8601+09:00 으로"""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=KST)
    return dt.astimezone(KST).isoformat(timespec="seconds")


def parse_iso(text: str) -> datetime:
    dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=KST)
    return dt


def apply_measurement(server_time_iso: str, sent_at: float, received_at: float) -> float:
    """GET /time 응답 하나로 차이를 갱신한다. 왕복 시간의 절반을 뺀다."""
    global _offset_sec, _measured_at
    server_ts = parse_iso(server_time_iso).timestamp()
    midpoint = (sent_at + received_at) / 2
    with _lock:
        _offset_sec = round(server_ts - midpoint, 3)
        _measured_at = received_at
        return _offset_sec


def panel_epoch() -> float:
    return time.time()
