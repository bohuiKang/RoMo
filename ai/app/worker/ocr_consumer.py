import asyncio
import json
import logging
import time
import boto3
from aio_pika import connect_robust, ExchangeType
from aio_pika.abc import AbstractIncomingMessage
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

EXCHANGE_NAME = "ai.ocr.exchange"
QUEUE_NAME = "ocr.request.queue"
ROUTING_KEY = "ocr.request"
DLX_NAME = "ai.ocr.dlx"
DLQ_NAME = "ocr.dlq"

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
    observe_ocr_queue_wait("ocr_consumer", time.time() - enqueued_at if enqueued_at else None)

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
        observe_ocr_job_success("ocr_consumer", elapsed_sec)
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
        observe_ocr_job_failure("ocr_consumer", elapsed_sec)
        logger.exception("OCR failed for job_id=%s", job_id)
        raise  # nack -> DLQ


async def _on_message(r: Redis, message: AbstractIncomingMessage) -> None:
    async with message.process(requeue=False):
        raw = message.body.decode()
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError:
            logger.error("Malformed JSON, skipping: %.200s", raw)
            return  # ack -- unprocessable message, discard
        msg.pop("@class", None)  # Spring GenericJackson2JsonRedisSerializer type field
        job_id = msg.get("jobId")
        s3_key = msg.get("s3Key")
        if job_id is None or not str(job_id).strip() or s3_key is None or not str(s3_key).strip():
            logger.error("Missing required fields (jobId, s3Key), skipping: %.200s", raw)
            return  # ack -- invalid message, discard
        enqueued_at = _parse_enqueued_at(msg.get("enqueuedAt", msg.get("enqueued_at")))
        await _process(r, job_id, s3_key, msg.get("requesterId"), enqueued_at)


async def run() -> None:
    if not settings.RABBITMQ_URL:
        raise RuntimeError("RABBITMQ_URL is required")
    start_metrics_server(settings.AI_METRICS_PORT, "ocr_consumer")
    if not settings.AWS_S3_BUCKET:
        logger.warning("AWS_S3_BUCKET is not set -- S3 downloads will fail")

    r = Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, decode_responses=True)
    connection = await connect_robust(settings.RABBITMQ_URL)

    async with connection:
        channel = await connection.channel()
        await channel.set_qos(prefetch_count=1)

        # DLX/DLQ --receives nack(requeue=False) messages
        dlx = await channel.declare_exchange(DLX_NAME, ExchangeType.DIRECT, durable=True)
        dlq = await channel.declare_queue(DLQ_NAME, durable=True)
        await dlq.bind(dlx, routing_key=ROUTING_KEY)

        exchange = await channel.declare_exchange(EXCHANGE_NAME, ExchangeType.DIRECT, durable=True)
        queue = await channel.declare_queue(
            QUEUE_NAME,
            durable=True,
            arguments={
                "x-dead-letter-exchange": DLX_NAME,
                "x-dead-letter-routing-key": ROUTING_KEY,
            },
        )
        await queue.bind(exchange, routing_key=ROUTING_KEY)
        logger.info("OCR consumer started --exchange: %s queue: %s", EXCHANGE_NAME, QUEUE_NAME)

        async def on_message(msg: AbstractIncomingMessage) -> None:
            await _on_message(r, msg)

        await queue.consume(on_message)

        try:
            await asyncio.Future()  # run forever
        finally:
            await r.aclose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run())
