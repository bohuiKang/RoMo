import json
import logging
import time
from typing import Optional
from arq import ArqRedis
from app.core.constants import OCR_JOB_TTL, OCR_JOB_KEY_PREFIX, JobStatus
from app.core.metrics import observe_ocr_job_failure, observe_ocr_job_success, observe_ocr_queue_wait
from app.core.webhook import notify_spring_webhook
from app.engines.gemini import GeminiVisionOCRAdapter

_adapter = GeminiVisionOCRAdapter()
logger = logging.getLogger(__name__)


async def process_ocr(
    ctx: dict,
    job_id: str,
    images: list[bytes],
    user_id: Optional[int] = None,
    enqueued_at: float | None = None,
) -> None:
    r: ArqRedis = ctx["redis"]
    key = f"{OCR_JOB_KEY_PREFIX}{job_id}"
    started_at = time.perf_counter()
    observe_ocr_queue_wait("arq_worker", time.time() - enqueued_at if enqueued_at else None)

    await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        result = await _adapter.process(images)
        result_payload = result.model_dump(mode="json")
        elapsed_sec = result.elapsed_sec or round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({
            "status": JobStatus.DONE,
            "result": result_payload,
        }))
        await notify_spring_webhook(
            job_id=job_id,
            user_id=user_id,
            success=True,
            raw_text=json.dumps(result_payload, ensure_ascii=False),
            category=result.category,
            ocr_engine=result.ocr_engine,
            ocr_confidence=result.ocr_confidence,
            model_used=result.ocr_model,
            elapsed_sec=elapsed_sec,
        )
        observe_ocr_job_success("arq_worker", elapsed_sec)
    except Exception as e:
        elapsed_sec = round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({
            "status": JobStatus.FAILED,
            "error": str(e),
        }))
        await notify_spring_webhook(
            job_id=job_id,
            user_id=user_id,
            success=False,
            raw_text=json.dumps({"error": str(e)}, ensure_ascii=False),
            elapsed_sec=elapsed_sec,
        )
        observe_ocr_job_failure("arq_worker", elapsed_sec)
