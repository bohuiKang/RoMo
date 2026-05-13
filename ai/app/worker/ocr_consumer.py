import asyncio
import json
import logging
import os
import time
import boto3
from redis.asyncio import Redis
from app.core.config import settings
from app.core.constants import OCR_JOB_KEY_PREFIX, OCR_JOB_TTL, JobStatus
from app.core.metrics import (
    observe_ocr_job_failure,
    observe_ocr_job_success,
    observe_ocr_queue_wait,
    start_metrics_server,
)
from app.core.webhook import notify_spring_webhook
from app.engines.gemini import GeminiVisionOCRAdapter

logger = logging.getLogger(__name__)

OCR_QUEUE_KEY = "ocr:request:queue"
BLPOP_TIMEOUT = 5  # seconds — allows graceful shutdown check

_adapter = GeminiVisionOCRAdapter()
_s3 = boto3.client(
    "s3",
    aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
    aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
    region_name=settings.AWS_REGION,
)


async def _download_from_s3(s3_key: str) -> bytes:
    def _sync() -> bytes:
        response = _s3.get_object(Bucket=settings.AWS_S3_BUCKET, Key=s3_key)
        return response["Body"].read()

    return await asyncio.to_thread(_sync)


def _parse_enqueued_at(value: object) -> float | None:
    if value is None:
        return None
    try:
        timestamp = float(value)
    except (TypeError, ValueError):
        return None
    if timestamp > 10_000_000_000:
        return timestamp / 1000
    return timestamp


async def _process(
    r: Redis,
    job_id: str,
    s3_key: str,
    requester_id: int | None,
    enqueued_at: float | None = None,
) -> None:
    key = f"{OCR_JOB_KEY_PREFIX}{job_id}"
    started_at = time.perf_counter()
    queue_wait_sec = time.time() - enqueued_at if enqueued_at else None
    observe_ocr_queue_wait("ocr_consumer", queue_wait_sec)
    logger.info(
        "[OCR-TIMELINE] ai queue_dequeued job_id=%s requester_id=%s at=%s epoch_ms=%d queue_wait_sec=%s",
        job_id,
        requester_id,
        time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        int(time.time() * 1000),
        round(queue_wait_sec, 3) if queue_wait_sec is not None else None,
    )

    await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        s3_start = time.perf_counter()
        logger.info(
            "[OCR-TIMELINE] ai s3_download_start job_id=%s at=%s epoch_ms=%d",
            job_id,
            time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            int(time.time() * 1000),
        )
        image_bytes = await _download_from_s3(s3_key)
        s3_download_sec = round(time.perf_counter() - s3_start, 3)
        logger.info(
            "[OCR-TIMELINE] ai s3_download_done job_id=%s bytes=%d s3_download_sec=%s at=%s epoch_ms=%d",
            job_id,
            len(image_bytes),
            s3_download_sec,
            time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            int(time.time() * 1000),
        )
        
        logger.info(
            "[OCR-TIMELINE] ai analysis_start job_id=%s at=%s epoch_ms=%d",
            job_id,
            time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            int(time.time() * 1000),
        )
        result = await _adapter.process(image_bytes)
        result_payload = result.model_dump(mode="json")
        
        # gemini_infer_sec는 어댑터에서 측정한 순수 AI 처리 시간
        gemini_infer_sec = result.elapsed_sec
        total_sec = round(time.perf_counter() - started_at, 3)

        logger.info(
            "[OCR-TIMELINE] ai analysis_done job_id=%s gemini_infer_sec=%s total_sec=%s s3_download_sec=%s at=%s epoch_ms=%d",
            job_id,
            gemini_infer_sec,
            total_sec,
            s3_download_sec,
            time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            int(time.time() * 1000),
        )
        
        await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.DONE, "result": result_payload}))
        
        logger.info(
            "[OCR-TIMELINE] ai->backend webhook_send_start job_id=%s at=%s epoch_ms=%d",
            job_id,
            time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            int(time.time() * 1000),
        )
        await notify_spring_webhook(
            job_id=job_id,
            user_id=requester_id,
            success=True,
            raw_text=json.dumps(result_payload, ensure_ascii=False),
            category=result.category,
            ocr_engine=result.ocr_engine,
            ocr_confidence=result.ocr_confidence,
            model_used=result.ocr_model,
            elapsed_sec=total_sec,
        )
        logger.info(
            "[OCR-TIMELINE] ai->backend webhook_send_done job_id=%s at=%s epoch_ms=%d",
            job_id,
            time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            int(time.time() * 1000),
        )
        observe_ocr_job_success("ocr_consumer", total_sec)
    except Exception as e:
        total_sec = round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.FAILED, "error": str(e)}))
        await notify_spring_webhook(
            job_id=job_id,
            user_id=requester_id,
            success=False,
            raw_text=json.dumps({"error": str(e)}, ensure_ascii=False),
            elapsed_sec=total_sec,
        )
        observe_ocr_job_failure("ocr_consumer", total_sec)
        logger.exception("OCR failed for job_id=%s", job_id)


async def _process_guarded(
    semaphore: asyncio.Semaphore,
    r: Redis,
    job_id: str,
    s3_key: str,
    requester_id: int | None,
    enqueued_at: float | None,
) -> None:
    async with semaphore:
        await _process(r, job_id, s3_key, requester_id, enqueued_at)


async def run() -> None:
    start_metrics_server(settings.AI_METRICS_PORT, "ocr_consumer")
    if not settings.AWS_S3_BUCKET:
        logger.warning("AWS_S3_BUCKET is not set — S3 downloads will fail")

    max_concurrent = max(1, int(os.environ.get("OCR_CONCURRENT", "15")))
    semaphore = asyncio.Semaphore(max_concurrent)
    pending: set[asyncio.Task] = set()

    r = Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, decode_responses=True)
    logger.info(
        "OCR consumer started — queue: %s, max_concurrent: %d", OCR_QUEUE_KEY, max_concurrent
    )
    try:
        while True:
            result = await r.blpop([OCR_QUEUE_KEY], timeout=BLPOP_TIMEOUT)
            if result is None:
                continue
            _, raw = result
            try:
                msg = json.loads(raw)
                msg.pop("@class", None)  # Spring GenericJackson2JsonRedisSerializer type field
                enqueued_at = _parse_enqueued_at(msg.get("enqueuedAt", msg.get("enqueued_at")))
                task = asyncio.create_task(
                    _process_guarded(
                        semaphore, r, msg["jobId"], msg["s3Key"], msg.get("requesterId"), enqueued_at
                    )
                )
                pending.add(task)
                task.add_done_callback(pending.discard)
            except Exception:
                logger.exception("Failed to handle message: %.200s", raw)
    finally:
        if pending:
            logger.info("Waiting for %d in-flight tasks to complete...", len(pending))
            await asyncio.gather(*pending, return_exceptions=True)
        await r.aclose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run())
