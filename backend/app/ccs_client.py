"""
중앙 PC (CCS) 와 주고받는 HTTP. 표준 라이브러리만 쓴다.

계약 (261207)
  GET  /time              -> {"server_time": "ISO8601+09:00"}
  GET  /panel/materials   -> {"items": [...]}
  GET  /panel/tank-lots   -> {"tanks": [...]}
  POST /panel/events      -> {"results": [...]}
"""
import json
import os
import threading
import urllib.error
import urllib.request
from typing import Any, Optional

from app.config import settings

_lock = threading.Lock()


class CcsError(Exception):
    pass


def _settings_path() -> str:
    return os.path.abspath(settings.panel_settings_file)


def get_ccs_url() -> str:
    """화면에서 바꾼 주소가 있으면 그것을, 없으면 설정 파일(.env) 값을 쓴다."""
    with _lock:
        try:
            with open(_settings_path(), encoding="utf-8") as f:
                url = (json.load(f) or {}).get("ccs_url")
                if url:
                    return str(url).rstrip("/")
        except (OSError, ValueError):
            pass
    return settings.ccs_url.rstrip("/")


def set_ccs_url(url: str) -> str:
    url = url.strip().rstrip("/")
    if not (url.startswith("http://") or url.startswith("https://")):
        raise ValueError("주소는 http:// 로 시작해야 합니다")
    with _lock:
        with open(_settings_path(), "w", encoding="utf-8") as f:
            json.dump({"ccs_url": url}, f, ensure_ascii=False, indent=2)
    return url


def request(method: str, path: str, body: Optional[dict] = None) -> Any:
    url = f"{get_ccs_url()}{path}"
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Accept", "application/json")
    if data is not None:
        req.add_header("Content-Type", "application/json; charset=utf-8")
    try:
        with urllib.request.urlopen(req, timeout=settings.ccs_timeout_sec) as res:
            return json.loads(res.read().decode("utf-8") or "null")
    except urllib.error.HTTPError as e:
        raise CcsError(f"HTTP {e.code} {path}") from e
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise CcsError(f"{type(e).__name__} {path}: {e}") from e
