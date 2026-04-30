import httpx
import logging
from typing import Optional
from app.core.config import settings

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

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(
                settings.SPRING_OCR_WEBHOOK_URL, json=payload, headers=headers
            )
            response.raise_for_status()
    except Exception:
        logger.exception("Webhook failed. job_id=%s user_id=%s", job_id, user_id)
