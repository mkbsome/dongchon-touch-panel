"""중앙 PC 와의 주기 작업: 이벤트 재전송, 시계 · 입고분 · 이절 LOT 갱신"""
import threading
import time

from app import ccs_cache, outbox
from app.config import settings

_wake = threading.Event()
_started = False


def wake() -> None:
    """저장 직후 바로 보내도록 깨운다."""
    _wake.set()


def _loop() -> None:
    last_refresh = 0.0
    while True:
        now = time.monotonic()
        if now - last_refresh >= settings.ccs_refresh_interval_sec:
            last_refresh = now
            try:
                ccs_cache.refresh()
            except Exception as e:  # 워커는 죽지 않는다
                print(f"[CCS] refresh error: {e}")
        try:
            result = outbox.flush()
            if result.get("sent") or result.get("rejected"):
                print(f"[CCS] events sent={result['sent']} rejected={result['rejected']}")
        except Exception as e:
            print(f"[CCS] flush error: {e}")
        _wake.wait(settings.ccs_send_interval_sec)
        _wake.clear()


def start() -> None:
    global _started
    if _started or not settings.ccs_worker_enabled:
        return
    _started = True
    threading.Thread(target=_loop, name="ccs-worker", daemon=True).start()


def refresh_now() -> None:
    ccs_cache.refresh()
    wake()
