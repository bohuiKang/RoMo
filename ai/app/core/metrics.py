import time
import logging
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Gauge, Histogram, generate_latest, start_http_server
from starlette.responses import Response
from app.core.redis import get_redis, ping_redis

logger = logging.getLogger(__name__)

ARQ_QUEUE_KEY = "arq:queue"
OCR_REQUEST_QUEUE_KEY = "ocr:request:queue"

HTTP_REQUESTS_TOTAL = Counter(
    "ai_http_requests_total",
    "Total AI API HTTP requests.",
    ["method", "path", "status"],
)

HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "ai_http_request_duration_seconds",
    "AI API HTTP request duration in seconds.",
    ["method", "path"],
)

OCR_REQUESTS_TOTAL = Counter(
    "ai_ocr_requests_total",
    "Total OCR receipt requests accepted by AI API.",
)

REDIS_UP = Gauge(
    "ai_redis_up",
    "Redis connectivity from AI API. 1 means reachable, 0 means unreachable.",
)

ARQ_QUEUE_LENGTH = Gauge(
    "ai_arq_queue_length",
    "Number of pending jobs in the ARQ queue used by ai-worker.",
)

OCR_REQUEST_QUEUE_LENGTH = Gauge(
    "ai_ocr_request_queue_length",
    "Number of pending jobs in the OCR request queue used by ocr-consumer.",
)

OCR_JOBS_PROCESSED_TOTAL = Counter(
    "ai_ocr_jobs_processed_total",
    "Total OCR jobs processed by AI workers.",
    ["source", "status"],
)

OCR_JOB_DURATION_SECONDS = Histogram(
    "ai_ocr_job_duration_seconds",
    "OCR job processing duration in seconds.",
    ["source"],
)

OCR_QUEUE_WAIT_SECONDS = Histogram(
    "ai_ocr_queue_wait_seconds",
    "OCR job queue wait duration in seconds.",
    ["source"],
)

STT_JOBS_PROCESSED_TOTAL = Counter(
    "ai_stt_jobs_processed_total",
    "Total STT jobs processed by AI workers.",
    ["source", "status"],
)

STT_JOB_DURATION_SECONDS = Histogram(
    "ai_stt_job_duration_seconds",
    "STT job processing duration in seconds.",
    ["source"],
)

STT_QUEUE_WAIT_SECONDS = Histogram(
    "ai_stt_queue_wait_seconds",
    "STT job queue wait duration in seconds.",
    ["source"],
)

WEBHOOK_REQUESTS_TOTAL = Counter(
    "ai_webhook_requests_total",
    "Total webhook requests from AI services to the backend.",
    ["status"],
)

WEBHOOK_DURATION_SECONDS = Histogram(
    "ai_webhook_duration_seconds",
    "Webhook request duration in seconds.",
)


def init_worker_metric_series(source: str) -> None:
    for status in ("success", "failure"):
        OCR_JOBS_PROCESSED_TOTAL.labels(source=source, status=status)
    OCR_JOB_DURATION_SECONDS.labels(source=source)
    OCR_QUEUE_WAIT_SECONDS.labels(source=source)

    for status in ("success", "failure", "skipped"):
        WEBHOOK_REQUESTS_TOTAL.labels(status=status)


def init_stt_metric_series(source: str) -> None:
    for status in ("success", "failure"):
        STT_JOBS_PROCESSED_TOTAL.labels(source=source, status=status)
    STT_JOB_DURATION_SECONDS.labels(source=source)
    STT_QUEUE_WAIT_SECONDS.labels(source=source)

    for status in ("success", "failure", "skipped"):
        WEBHOOK_REQUESTS_TOTAL.labels(status=status)


def start_metrics_server(port: int, source: str, consumer_type: str = "ocr") -> bool:
    started = False
    if port > 0:
        if consumer_type == "stt":
            init_stt_metric_series(source)
        else:
            init_worker_metric_series(source)
        try:
            start_http_server(port)
            started = True
        except OSError:
            logger.exception("Failed to start metrics server. source=%s port=%s", source, port)
    return started


# 수정
def normalize_path(path: str) -> str:
    if path.startswith("/ocr/status/"):
        return "/ocr/status/{job_id}"
    if path.startswith("/stt/status/"):
        return "/stt/status/{job_id}"
    return path


def observe_http_request(method: str, path: str, status_code: int, elapsed_seconds: float) -> None:
    normalized_path = normalize_path(path)
    status = str(status_code)
    HTTP_REQUESTS_TOTAL.labels(method=method, path=normalized_path, status=status).inc()
    HTTP_REQUEST_DURATION_SECONDS.labels(method=method, path=normalized_path).observe(elapsed_seconds)


def observe_ocr_request() -> None:
    OCR_REQUESTS_TOTAL.inc()


def observe_ocr_job_success(source: str, elapsed_seconds: float) -> None:
    OCR_JOBS_PROCESSED_TOTAL.labels(source=source, status="success").inc()
    OCR_JOB_DURATION_SECONDS.labels(source=source).observe(elapsed_seconds)


def observe_ocr_job_failure(source: str, elapsed_seconds: float) -> None:
    OCR_JOBS_PROCESSED_TOTAL.labels(source=source, status="failure").inc()
    OCR_JOB_DURATION_SECONDS.labels(source=source).observe(elapsed_seconds)


def observe_ocr_queue_wait(source: str, elapsed_seconds: float | None) -> None:
    if elapsed_seconds is not None and elapsed_seconds >= 0:
        OCR_QUEUE_WAIT_SECONDS.labels(source=source).observe(elapsed_seconds)


def observe_stt_job_success(source: str, elapsed_seconds: float) -> None:
    STT_JOBS_PROCESSED_TOTAL.labels(source=source, status="success").inc()
    STT_JOB_DURATION_SECONDS.labels(source=source).observe(elapsed_seconds)


def observe_stt_job_failure(source: str, elapsed_seconds: float) -> None:
    STT_JOBS_PROCESSED_TOTAL.labels(source=source, status="failure").inc()
    STT_JOB_DURATION_SECONDS.labels(source=source).observe(elapsed_seconds)


def observe_stt_queue_wait(source: str, elapsed_seconds: float | None) -> None:
    if elapsed_seconds is not None and elapsed_seconds >= 0:
        STT_QUEUE_WAIT_SECONDS.labels(source=source).observe(elapsed_seconds)


def observe_webhook_success(elapsed_seconds: float) -> None:
    WEBHOOK_REQUESTS_TOTAL.labels(status="success").inc()
    WEBHOOK_DURATION_SECONDS.observe(elapsed_seconds)


def observe_webhook_failure(elapsed_seconds: float) -> None:
    WEBHOOK_REQUESTS_TOTAL.labels(status="failure").inc()
    WEBHOOK_DURATION_SECONDS.observe(elapsed_seconds)


def observe_webhook_skipped() -> None:
    WEBHOOK_REQUESTS_TOTAL.labels(status="skipped").inc()


async def refresh_runtime_metrics() -> None:
    redis_ok = await ping_redis()
    REDIS_UP.set(1 if redis_ok else 0)

    if not redis_ok:
        ARQ_QUEUE_LENGTH.set(0)
        OCR_REQUEST_QUEUE_LENGTH.set(0)
        return

    try:
        r = await get_redis()
        arq_queue_length = await r.zcard(ARQ_QUEUE_KEY)
        ocr_request_queue_length = await r.llen(OCR_REQUEST_QUEUE_KEY)
        ARQ_QUEUE_LENGTH.set(arq_queue_length)
        OCR_REQUEST_QUEUE_LENGTH.set(ocr_request_queue_length)
    except Exception:
        REDIS_UP.set(0)
        ARQ_QUEUE_LENGTH.set(0)
        OCR_REQUEST_QUEUE_LENGTH.set(0)


async def metrics_response() -> Response:
    await refresh_runtime_metrics()
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)

# 안 쓰이는 것 같아서 일단 주석처리 해놓았습니다
# class RequestTimer:
#     def __init__(self) -> None:
#         self.started_at = time.monotonic()

#     def elapsed_seconds(self) -> float:
#         return time.monotonic() - self.started_at
