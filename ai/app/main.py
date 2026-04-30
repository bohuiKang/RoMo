import time
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from app.core import redis
from app.core.metrics import metrics_response, normalize_path, observe_http_request
from app.api.ocr import router as ocr_router
from app.api.stt import router as stt_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await redis.init()
    yield
    await redis.close()


app = FastAPI(title="Romo AI Server", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.monotonic()
    response = await call_next(request)
    elapsed_seconds = time.monotonic() - start
    route = request.scope.get("route")
    path = getattr(route, "path", None) or normalize_path(request.url.path)
    observe_http_request(request.method, path, response.status_code, elapsed_seconds)
    logger.info(f"{request.method} {request.url.path} → {response.status_code} ({elapsed_seconds * 1000:.1f}ms)")
    return response


@app.get("/metrics", include_in_schema=False)
async def metrics():
    return await metrics_response()


app.include_router(ocr_router)
# app.include_router(stt_router)  # Phase 2에서 활성화
