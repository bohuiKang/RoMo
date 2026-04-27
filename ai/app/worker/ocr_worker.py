import json
import logging
import time
from typing import Optional
from arq import ArqRedis
from app.core.constants import OCR_JOB_TTL, OCR_JOB_KEY_PREFIX, JobStatus
from app.core.config import settings
from app.engines.gemini import GeminiVisionOCRAdapter
import httpx

_adapter = GeminiVisionOCRAdapter()
logger = logging.getLogger(__name__)


async def _notify_spring_webhook(
    *,
    job_id: str,
    user_id: Optional[int],
    success: bool,
    raw_text: Optional[str] = None,
    ocr_engine: Optional[str] = None,
    ocr_confidence: Optional[float] = None,
    model_used: Optional[str] = None,
    elapsed_sec: Optional[float] = None,
) -> None:
    if not settings.SPRING_OCR_WEBHOOK_URL or user_id is None:
        return

    headers = {}
    if settings.SPRING_OCR_WEBHOOK_SECRET:
        headers["X-OCR-WEBHOOK-SECRET"] = settings.SPRING_OCR_WEBHOOK_SECRET

    payload = {
        "jobId": job_id,
        "userId": user_id,
        "success": success,
        "rawText": raw_text,
        "ocrEngine": ocr_engine,
        "ocrConfidence": ocr_confidence,
        "modelUsed": model_used,
        "elapsedSec": elapsed_sec,
    }

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(settings.SPRING_OCR_WEBHOOK_URL, json=payload, headers=headers)
            response.raise_for_status()
    except Exception:
        logger.exception("Failed to send OCR webhook. job_id=%s user_id=%s", job_id, user_id)


async def process_ocr(ctx: dict, job_id: str, image: bytes, user_id: Optional[int] = None) -> None:
    r: ArqRedis = ctx["redis"]
    key = f"{OCR_JOB_KEY_PREFIX}{job_id}"
    started_at = time.perf_counter()

    await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        result = await _adapter.process(image)
        result_payload = result.model_dump(mode="json")
        elapsed_sec = result.elapsed_sec or round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({
            "status": JobStatus.DONE,
            "result": result_payload,
        }))
        await _notify_spring_webhook(
            job_id=job_id,
            user_id=user_id,
            success=True,
            raw_text=json.dumps(result_payload, ensure_ascii=False),
            ocr_engine=result.ocr_engine,
            ocr_confidence=result.ocr_confidence,
            model_used=result.ocr_model,
            elapsed_sec=elapsed_sec,
        )
    except Exception as e:
        elapsed_sec = round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({
            "status": JobStatus.FAILED,
            "error": str(e),
        }))
        await _notify_spring_webhook(
            job_id=job_id,
            user_id=user_id,
            success=False,
            raw_text=json.dumps({"error": str(e)}, ensure_ascii=False),
            elapsed_sec=elapsed_sec,
        )


