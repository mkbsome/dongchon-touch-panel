"""
중앙 PC 에서 받은 입고분 목록과 조별 이절 LOT 를 로컬 파일에 보관한다.
중앙 PC 가 꺼져 있어도 마지막으로 받은 목록으로 새 배치를 시작할 수 있다.
"""
import json
import os
import threading
from typing import Any

from app import ccs_client, clock
from app.config import settings

_lock = threading.Lock()
_state: dict[str, Any] = {
    "materials": [], "materials_at": None,
    "tank_lots": [], "tank_lots_at": None,
    "online": False, "last_ok_at": None, "last_error": None,
}
_loaded = False


def _path() -> str:
    return os.path.abspath(settings.ccs_cache_file)


def _load() -> None:
    global _loaded
    if _loaded:
        return
    _loaded = True
    try:
        with open(_path(), encoding="utf-8") as f:
            saved = json.load(f) or {}
        for key in ("materials", "materials_at", "tank_lots", "tank_lots_at"):
            if key in saved:
                _state[key] = saved[key]
    except (OSError, ValueError):
        pass


def _save() -> None:
    keep = {k: _state[k] for k in ("materials", "materials_at", "tank_lots", "tank_lots_at")}
    tmp = _path() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(keep, f, ensure_ascii=False, indent=1)
    os.replace(tmp, _path())


def snapshot() -> dict:
    with _lock:
        _load()
        return json.loads(json.dumps(_state))


def mark(online: bool, error: str | None = None) -> None:
    with _lock:
        _state["online"] = online
        if online:
            _state["last_ok_at"] = clock.to_iso(clock.now_kst())
            _state["last_error"] = None
        else:
            _state["last_error"] = error


def refresh() -> None:
    """시계 차이, 입고분, 이절 LOT 를 한 번씩 받아 온다. 실패한 항목은 이전 값을 둔다."""
    try:
        t0 = clock.panel_epoch()
        res = ccs_client.request("GET", "/time")
        t1 = clock.panel_epoch()
        clock.apply_measurement(res["server_time"], t0, t1)
    except (ccs_client.CcsError, KeyError, TypeError, ValueError) as e:
        mark(False, str(e))
        return
    mark(True)

    now_iso = clock.to_iso(clock.now_kst())
    try:
        items = ccs_client.request("GET", "/panel/materials").get("items", [])
        with _lock:
            _load()
            _state["materials"], _state["materials_at"] = items, now_iso
            _save()
    except (ccs_client.CcsError, AttributeError, OSError) as e:
        mark(True, f"materials: {e}")
    try:
        tanks = ccs_client.request("GET", "/panel/tank-lots").get("tanks", [])
        with _lock:
            _load()
            _state["tank_lots"], _state["tank_lots_at"] = tanks, now_iso
            _save()
    except (ccs_client.CcsError, AttributeError, OSError) as e:
        mark(True, f"tank-lots: {e}")
