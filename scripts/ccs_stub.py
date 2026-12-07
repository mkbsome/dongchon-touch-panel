"""
중앙 PC (CCS) 흉내 서버. 패널 시험용.

계약 (261207) 의 네 경로만 흉내 낸다.
  GET  /time              {"server_time": "ISO8601+09:00"}
  GET  /panel/materials   최근 30일 입고분
  GET  /panel/tank-lots   조별 이절 LOT
  POST /panel/events      {"events": [...]} -> {"results": [...]}

시험용 경로
  GET  /_events           받은 이벤트 전체 (받은 순서)

실행
  python scripts/ccs_stub.py                 # 0.0.0.0:8600
  python scripts/ccs_stub.py --skew 12       # 중앙 PC 시계를 12초 앞당겨 시계 차이 표시 시험
  python scripts/ccs_stub.py --log events.jsonl
표준 라이브러리만 쓴다.
"""
import argparse
import json
import threading
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

KST = timezone(timedelta(hours=9))
KINDS = {
    "batch_started": ["batch_code", "tank_no"],
    "batch_ended": ["batch_code", "tank_no"],
    "batch_measure": ["batch_code"],
    "batch_wash": ["batch_code", "round"],
    "batch_result": ["batch_code"],
}

STATE = {"events": [], "ids": set(), "skew": 0.0, "log": None}
LOCK = threading.Lock()


def now() -> datetime:
    return datetime.now(KST) + timedelta(seconds=STATE["skew"])


def sample_materials() -> list[dict]:
    today = now().date()
    rows = [
        ("RM-{d}-01", 0, "불암3호", "해남", "해남농협", 12.4),
        ("RM-{d}-02", 1, "휘모리", "괴산", "괴산유통", 8.0),
        ("RM-{d}-03", 3, "불암플러스", "평창", "대관령영농", 10.2),
        ("RM-{d}-04", 9, "청명가을", "무안", "무안산지", 6.5),
    ]
    out = []
    for code, days, variety, origin, supplier, qty in rows:
        d = today - timedelta(days=days)
        out.append({"code": code.format(d=d.strftime("%Y%m%d")), "received_date": d.isoformat(),
                    "variety": variety, "origin": origin, "supplier": supplier, "qty_ton": qty})
    return out


def sample_tank_lots() -> list[dict]:
    d = now().strftime("%Y%m%d")
    return [
        {"tank_no": 1, "lots": [{"lot_no": f"LOT-{d}-001", "count": 380}]},
        {"tank_no": 3, "lots": [{"lot_no": f"LOT-{d}-004", "count": 412},
                                {"lot_no": f"LOT-{d}-005", "count": 96}]},
        {"tank_no": 5, "lots": []},
    ]


def judge(ev: dict) -> dict:
    eid = ev.get("event_id")
    if not eid:
        return {"event_id": eid, "status": "rejected", "reason": "event_id 없음"}
    kind = ev.get("kind")
    if kind not in KINDS:
        return {"event_id": eid, "status": "rejected", "reason": f"모르는 kind {kind}"}
    data = ev.get("data") or {}
    missing = [k for k in KINDS[kind] if data.get(k) in (None, "")]
    if missing or not ev.get("occurred_at"):
        return {"event_id": eid, "status": "rejected", "reason": f"빠진 값 {missing or ['occurred_at']}"}
    with LOCK:
        if eid in STATE["ids"]:
            return {"event_id": eid, "status": "duplicate"}
        STATE["ids"].add(eid)
        row = {"received_at": now().isoformat(timespec="seconds"), **ev}
        STATE["events"].append(row)
        if STATE["log"]:
            with open(STATE["log"], "a", encoding="utf-8") as f:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
    print(f"[stub] {kind:14s} {eid}  at={ev.get('occurred_at')}")
    return {"event_id": eid, "status": "accepted"}


class Handler(BaseHTTPRequestHandler):
    def _send(self, code: int, body) -> None:
        raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/time":
            return self._send(200, {"server_time": now().isoformat(timespec="milliseconds")})
        if path == "/panel/materials":
            return self._send(200, {"items": sample_materials()})
        if path == "/panel/tank-lots":
            return self._send(200, {"tanks": sample_tank_lots()})
        if path == "/_events":
            with LOCK:
                return self._send(200, {"events": list(STATE["events"])})
        return self._send(404, {"detail": "not found"})

    def do_POST(self):
        if self.path.split("?")[0] != "/panel/events":
            return self._send(404, {"detail": "not found"})
        try:
            length = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
        except ValueError:
            return self._send(400, {"detail": "JSON 이 아님"})
        results = [judge(ev) for ev in body.get("events", [])]
        return self._send(200, {"results": results})

    def log_message(self, fmt, *args):  # 요청마다 찍지 않는다
        pass


def main() -> None:
    ap = argparse.ArgumentParser(description="중앙 PC 흉내 서버")
    ap.add_argument("--host", default="0.0.0.0")
    ap.add_argument("--port", type=int, default=8600)
    ap.add_argument("--skew", type=float, default=0.0, help="중앙 PC 시계를 이만큼(초) 앞당김")
    ap.add_argument("--log", default=None, help="받은 이벤트를 JSONL 로 덧붙여 쓸 파일")
    args = ap.parse_args()
    STATE["skew"], STATE["log"] = args.skew, args.log
    if args.log:  # 다시 켰을 때 중복 판정을 이어 간다
        try:
            with open(args.log, encoding="utf-8") as f:
                for line in f:
                    row = json.loads(line)
                    STATE["events"].append(row)
                    STATE["ids"].add(row["event_id"])
        except FileNotFoundError:
            pass
    print(f"[stub] CCS stub on http://{args.host}:{args.port} skew={args.skew}s")
    ThreadingHTTPServer((args.host, args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
