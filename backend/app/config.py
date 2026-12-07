from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Local Database (SQLite)
    database_url: str = "sqlite:///./dongchon.db"

    # 중앙 PC (CCS). 패널은 클라우드 DB 에 직접 쓰지 않고 중앙 PC 로만 보낸다.
    # .env 의 CCS_URL 로 바꾸거나, 화면 「설정」에서 바꾼 값이 panel_settings.json 에 남는다.
    ccs_url: str = "http://127.0.0.1:8600"
    ccs_timeout_sec: float = 5.0
    ccs_send_interval_sec: float = 10.0     # 미전송 이벤트 재전송 주기
    ccs_refresh_interval_sec: float = 30.0  # 시계 · 입고분 · 이절 LOT 갱신 주기
    clock_warn_sec: float = 5.0             # 시계 차이가 이 값을 넘으면 화면에 표시
    panel_settings_file: str = "panel_settings.json"
    ccs_cache_file: str = "ccs_cache.json"
    ccs_worker_enabled: bool = True

    # API Settings
    api_title: str = "Dongchon Pickling System API"
    api_version: str = "1.1.0"

    # CORS
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
