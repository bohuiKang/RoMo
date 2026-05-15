import httpx
import logging
import time
from typing import Optional
from app.core.config import settings
from app.core.metrics import observe_webhook_failure, observe_webhook_skipped, observe_webhook_success

logger = logging.getLogger(__name__)


async def notify_spring_webhook(
    *,
    job_id: str,
    user_id: Optional[int],
    success: bool,
    raw_text: Optional[str] = None,
    category: Optional[str] = None,
    ocr_engine: Optional[str] = None,
    ocr_confidence: Optional[float] = None,
    model_used: Optional[str] = None,
    elapsed_sec: Optional[float] = None,
) -> None:
    if not settings.SPRING_OCR_WEBHOOK_URL:
        observe_webhook_skipped()
        return

    headers = {}
    if settings.OCR_WEBHOOK_SECRET:
        headers["X-OCR-WEBHOOK-SECRET"] = settings.OCR_WEBHOOK_SECRET

    payload = {
        "jobId": job_id,
        "success": success,
        "rawText": raw_text,
        "category": category,
        "ocrEngine": ocr_engine,
        "ocrConfidence": ocr_confidence,
        "modelUsed": model_used,
        "elapsedSec": elapsed_sec,
    }

    started_at = time.perf_counter()
    try:
        # Nginx can redirect internal HTTP webhook calls to HTTPS (301/302).
        # Follow redirects so OCR completion callbacks are not dropped.
        logger.info(
            "[OCR-TIMELINE] ai->backend webhook_http_start job_id=%s user_id=%s at=%s epoch_ms=%d",
            job_id,
            user_id,
            time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            int(time.time() * 1000),
        )
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            response = await client.post(
                settings.SPRING_OCR_WEBHOOK_URL, json=payload, headers=headers
            )
            response.raise_for_status()
        logger.info(
            "[OCR-TIMELINE] ai->backend webhook_http_done job_id=%s user_id=%s status=%s duration_ms=%.1f at=%s epoch_ms=%d",
            job_id,
            user_id,
            response.status_code,
            (time.perf_counter() - started_at) * 1000,
            time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            int(time.time() * 1000),
        )
        final_host = response.url.host or "unknown"
        if response.history:
            logger.warning(
                "Webhook request redirected. job_id=%s user_id=%s redirects=%s final_host=%s",
                job_id,
                user_id,
                len(response.history),
                final_host,
            )
        else:
            logger.info(
                "Webhook request completed. job_id=%s user_id=%s status=%s final_host=%s",
                job_id,
                user_id,
                response.status_code,
                final_host,
            )
        observe_webhook_success(time.perf_counter() - started_at)
    except Exception:
        observe_webhook_failure(time.perf_counter() - started_at)
        logger.exception("Webhook failed. job_id=%s user_id=%s", job_id, user_id)


async def notify_stt_webhook(
    *,
    job_id: str,
    user_id: Optional[int],
    success: bool,
    raw_text: Optional[str] = None,
    items: Optional[list] = None,
    total_amount: Optional[int] = None,
    confidence: Optional[float] = None,
    elapsed_sec: Optional[float] = None,
) -> None:
    if not settings.SPRING_STT_WEBHOOK_URL:
        observe_webhook_skipped()
        return

    headers = {}
    if settings.STT_WEBHOOK_SECRET:
        headers["X-STT-WEBHOOK-SECRET"] = settings.STT_WEBHOOK_SECRET

    payload = {
        "jobId": job_id,
        "userId": user_id,
        "success": success,
        "rawText": raw_text,
        "items": items,
        "totalAmount": total_amount,
        "confidence": confidence,
        "elapsedSec": elapsed_sec,
    }

    started_at = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(
                settings.SPRING_STT_WEBHOOK_URL, json=payload, headers=headers
            )
            response.raise_for_status()
        observe_webhook_success(time.perf_counter() - started_at)
    except Exception:
        observe_webhook_failure(time.perf_counter() - started_at)
        logger.exception("STT webhook failed. job_id=%s user_id=%s", job_id, user_id)
