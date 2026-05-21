import asyncio
from importlib import import_module

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from config import settings
from exceptions import AIServiceError
from latency import LatencyTracker
from logging_config import configure_logging, get_logger

stt_router = import_module("routers.stt")
lang_router = import_module("routers.lang")
tts_router = import_module("routers.tts")
multilingual_router = import_module("routers.multilingual")

configure_logging()
logger = get_logger(__name__)

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="FastAPI AI microservice for speech, language, TTS, and multilingual workflows.",
)

settings.audio_output_dir.mkdir(parents=True, exist_ok=True)
app.mount("/static", StaticFiles(directory=str(settings.static_dir)), name="static")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def structured_request_logging(request: Request, call_next):
    tracker = LatencyTracker(
        "http_request",
        {"method": request.method, "path": request.url.path},
    )
    logger.info(
        "request_started",
        extra={"method": request.method, "path": request.url.path},
    )

    with tracker.span("total_response"):
        response = await call_next(request)

    logger.info(
        "request_finished",
        extra={
            "method": request.method,
            "path": request.url.path,
            "status_code": response.status_code,
            "total_latency_ms": tracker.metrics["total_response_latency_ms"],
        },
    )
    response.headers["X-Response-Latency-Ms"] = str(
        tracker.metrics["total_response_latency_ms"]
    )
    return response


@app.exception_handler(AIServiceError)
async def ai_service_error_handler(_: Request, exc: AIServiceError):
    logger.warning(
        "ai_service_error",
        extra={"error_code": exc.error_code, "detail": exc.detail},
    )
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.error_code, "message": exc.detail}},
    )


@app.exception_handler(Exception)
async def unhandled_error_handler(_: Request, exc: Exception):
    logger.exception("unhandled_error", extra={"detail": str(exc)})
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "internal_error", "message": "Internal server error"}},
    )


async def check_tcp(host: str, port: int) -> dict[str, str | int]:
    try:
        _, writer = await asyncio.wait_for(
            asyncio.open_connection(host, port),
            timeout=0.75,
        )
        writer.close()
        await writer.wait_closed()
        return {"host": host, "port": port, "status": "ok"}
    except Exception:
        return {"host": host, "port": port, "status": "unavailable"}


@app.get("/", tags=["health"])
async def root():
    return {
        "message": "AI Service Running",
        "service": settings.app_name,
        "version": settings.app_version,
    }


@app.get("/health", tags=["health"])
async def health_check():
    postgres, redis = await asyncio.gather(
        check_tcp(settings.postgres_host, settings.postgres_port),
        check_tcp(settings.redis_host, settings.redis_port),
    )
    dependencies = {"postgres": postgres, "redis": redis}
    ready = all(item["status"] == "ok" for item in dependencies.values())
    return {
        "status": "ok" if ready else "degraded",
        "service": settings.app_name,
        "version": settings.app_version,
        "dependencies": dependencies,
    }

app.include_router(stt_router.router, prefix="/api/v1/stt", tags=["speech-to-text"])
app.include_router(lang_router.router, prefix="/api/v1/language", tags=["language-detection"])
app.include_router(tts_router.router, prefix="/api/v1/tts", tags=["text-to-speech"])
app.include_router(multilingual_router.router, prefix="/api/v1/multilingual", tags=["multilingual"])
