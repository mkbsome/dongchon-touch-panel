from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app import ccs_worker, migrate
from app.routers import batches, measurements, export, wash, admin, panel

# Create FastAPI app
app = FastAPI(
    title=settings.api_title,
    version=settings.api_version,
    description="Dongchon Pickling Condition Input System - Backend API"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(batches.router)
app.include_router(measurements.router)
app.include_router(export.router)
app.include_router(wash.router)
app.include_router(admin.router, prefix="/admin", tags=["admin"])
app.include_router(panel.router)


@app.on_event("startup")
def on_startup():
    """Initialize database on startup"""
    print("Initializing database...")
    init_db()
    migrate.run()
    print("Database initialized!")
    ccs_worker.start()  # 중앙 PC 로 이벤트 전송 · 시계 보정 · 입고분 갱신


@app.get("/")
def root():
    return {
        "message": "Dongchon Pickling System API",
        "version": settings.api_version,
        "docs": "/docs"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}
