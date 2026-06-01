from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.config import get_settings
from app.core.logging import setup_logging
from app.core.sqlite_compat import configure_sqlite_metadata
from app.database import Base
from app import models  # noqa: F401 — register ORM models on Base.metadata
from app.scheduler.followup_scheduler import start_scheduler, stop_scheduler

settings = get_settings()
setup_logging()

if settings.DATABASE_URL.startswith("sqlite"):
    configure_sqlite_metadata(Base.metadata)


@asynccontextmanager
async def lifespan(app: FastAPI):
    start_scheduler()
    yield
    stop_scheduler()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.get("/health")
async def health_check():
    return {"status": "healthy", "version": settings.APP_VERSION}


@app.get("/")
async def root():
    return {"message": settings.APP_NAME, "docs": "/api/docs"}
