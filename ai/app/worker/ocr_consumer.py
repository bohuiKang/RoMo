import asyncio
import json
import logging
import time
import boto3
from redis.asyncio import Redis
from app.core.config import settings
from app.core.constants import OCR_JOB_KEY_PREFIX, OCR_JOB_TTL, JobStatus
from app.core.webhook import notify_spring_webhook
from app.engines.gemini import GeminiVisionOCRAdapter

logger = logging.getLogger(__name__)

OCR_QUEUE_KEY = "ocr:request:queue"
BLPOP_TIMEOUT = 5  # seconds — allows graceful shutdown check

_adapter = GeminiVisionOCRAdapter()
_s3 = boto3.client(
    "s3",
    aws_access_key_id=settings.AWS_ACCESS_KEY,
    aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
    region_name=settings.AWS_REGION,
)


async def _download_from_s3(s3_key: str) -> bytes:
    def _sync() -> bytes:
        response = _s3.get_object(Bucket=settings.AWS_S3_BUCKET, Key=s3_key)
        return response["Body"].read()

    return await asyncio.to_thread(_sync)


async def _process(r: Redis, job_id: str, s3_key: str, requester_id: int | None) -> None:
    key = f"{OCR_JOB_KEY_PREFIX}{job_id}"
    started_at = time.perf_counter()

    await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        image_bytes = await _download_from_s3(s3_key)
        result = await _adapter.process(image_bytes)
        result_payload = result.model_dump(mode="json")
        elapsed_sec = result.elapsed_sec or round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.DONE, "result": result_payload}))
        await notify_spring_webhook(
            job_id=job_id,
            user_id=requester_id,
            success=True,
            raw_text=json.dumps(result_payload, ensure_ascii=False),
            category=result.category,
            ocr_engine=result.ocr_engine,
            ocr_confidence=result.ocr_confidence,
            model_used=result.ocr_model,
            elapsed_sec=elapsed_sec,
        )
    except Exception as e:
        elapsed_sec = round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.FAILED, "error": str(e)}))
        await notify_spring_webhook(
            job_id=job_id,
            user_id=requester_id,
            success=False,
            raw_text=json.dumps({"error": str(e)}, ensure_ascii=False),
            elapsed_sec=elapsed_sec,
        )
        logger.exception("OCR failed for job_id=%s", job_id)


async def run() -> None:
    if not settings.AWS_S3_BUCKET:
        logger.warning("AWS_S3_BUCKET is not set — S3 downloads will fail")
    r = Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, decode_responses=True)
    logger.info("OCR consumer started — queue: %s", OCR_QUEUE_KEY)
    try:
        while True:
            result = await r.blpop([OCR_QUEUE_KEY], timeout=BLPOP_TIMEOUT)
            if result is None:
                continue
            _, raw = result
            try:
                msg = json.loads(raw)
                msg.pop("@class", None)  # Spring GenericJackson2JsonRedisSerializer type field
                await _process(r, msg["jobId"], msg["s3Key"], msg.get("requesterId"))
            except Exception:
                logger.exception("Failed to handle message: %.200s", raw)
    finally:
        await r.aclose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run())
