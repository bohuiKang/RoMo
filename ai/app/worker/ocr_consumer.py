import asyncio
import json
import logging
import os
import time
import boto3
from aio_pika import DeliveryMode, ExchangeType, Message, connect_robust
from aio_pika.abc import AbstractIncomingMessage
from redis.asyncio import Redis
from app.core.config import settings
from app.core.constants import OCR_JOB_KEY_PREFIX, OCR_JOB_TTL, JobStatus
from app.core.metrics import (
    observe_message_discarded,
    observe_ocr_job_failure,
    observe_ocr_job_success,
    observe_ocr_queue_wait,
    start_metrics_server,
)
from app.engines.gemini import GeminiVisionOCRAdapter

logger = logging.getLogger(__name__)

EXCHANGE_NAME = "ocr.exchange"
QUEUE_NAME = "ocr.request.queue"
ROUTING_KEY = "ocr.request.key"
RESPONSE_QUEUE_NAME = "ocr.response.queue"
RESPONSE_ROUTING_KEY = "ocr.response.key"
DLX_NAME = "ai.ocr.dlx"
DLQ_NAME = "ocr.dlq"
DLQ_ROUTING_KEY = "ocr.dead"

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
    response_exchange,
    job_id: str,
    s3_keys: list[str],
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
        image_list = await asyncio.gather(*[_download_from_s3(k) for k in s3_keys])
        result = await _adapter.process(image_list)
        result_payload = result.model_dump(mode="json")
        elapsed_sec = result.elapsed_sec or round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.DONE, "result": result_payload}))
        await _publish_ocr_result(
            response_exchange,
            {
                "jobId": job_id,
                "success": True,
                "rawText": json.dumps(result_payload, ensure_ascii=False),
                "category": result.category,
                "ocrEngine": result.ocr_engine,
                "ocrConfidence": result.ocr_confidence,
                "modelUsed": result.ocr_model,
                "elapsedSec": elapsed_sec,
                "taskType": "OCR",
            },
        )
        observe_ocr_job_success("ocr_consumer", elapsed_sec)
    except Exception as e:
        elapsed_sec = round(time.perf_counter() - started_at, 3)
        await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.FAILED, "error": str(e)}))
        try:
            await _publish_ocr_result(
                response_exchange,
                {
                    "jobId": job_id,
                    "success": False,
                    "rawText": json.dumps({"error": str(e)}, ensure_ascii=False),
                    "elapsedSec": elapsed_sec,
                    "taskType": "OCR",
                },
            )
        except Exception:
            logger.exception("Failed to publish OCR failure result. job_id=%s", job_id)
        observe_ocr_job_failure("ocr_consumer", elapsed_sec)
        logger.exception("OCR failed for job_id=%s", job_id)
        raise  # nack -> DLQ


async def _publish_ocr_result(response_exchange, payload: dict) -> None:
    await response_exchange.publish(
        Message(
            json.dumps(payload, ensure_ascii=False).encode(),
            content_type="application/json",
            delivery_mode=DeliveryMode.PERSISTENT,
        ),
        routing_key=RESPONSE_ROUTING_KEY,
    )


async def _on_message(r: Redis, response_exchange, message: AbstractIncomingMessage) -> None:
    async with message.process(requeue=False):
        raw = message.body.decode()
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError:
            logger.error("Malformed JSON, skipping: %.200s", raw)
            observe_message_discarded("ocr_consumer", "malformed_json")
            return  # ack -- unprocessable message, discard
        msg.pop("@class", None)  # Spring GenericJackson2JsonRedisSerializer type field

        job_id = msg.get("jobId")
        s3_keys = msg.get("s3Keys")
        if not s3_keys:
            single_key = msg.get("s3Key")
            s3_keys = [single_key] if single_key else []

        if job_id is None or not str(job_id).strip():
            logger.error("Missing jobId, skipping: %.200s", raw)
            observe_message_discarded("ocr_consumer", "missing_job_id")
            return  # ack -- jobId 없으면 백엔드에 실패 통지 불가
        if not s3_keys:
            logger.error("Missing s3Keys/s3Key, publishing failure. jobId=%s", job_id)
            try:
                await _publish_ocr_result(
                    response_exchange,
                    {
                        "jobId": job_id,
                        "success": False,
                        "rawText": json.dumps({"error": "missing s3Keys"}, ensure_ascii=False),
                        "elapsedSec": 0.0,
                        "taskType": "OCR",
                    },
                )
                return
            except Exception:
                logger.exception("Failed to publish missing-s3key failure result. job_id=%s", job_id)
                raise  # nack -> DLQ

        enqueued_at = _parse_enqueued_at(msg.get("enqueuedAt", msg.get("enqueued_at")))
        await _process(r, response_exchange, str(job_id), s3_keys, msg.get("requesterId"), enqueued_at)


async def run() -> None:
    if not settings.RABBITMQ_URL:
        raise RuntimeError("RABBITMQ_URL is required")
    start_metrics_server(settings.AI_METRICS_PORT, "ocr_consumer")
    if not settings.AWS_S3_BUCKET:
        logger.warning("AWS_S3_BUCKET is not set -- S3 downloads will fail")

    try:
        max_concurrent = max(1, int(os.environ.get("OCR_CONCURRENT", "15")))
    except ValueError:
        logger.warning("OCR_CONCURRENT is not a valid integer, defaulting to 15")
        max_concurrent = 15
    r = Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, decode_responses=True)
    connection = await connect_robust(settings.RABBITMQ_URL)

    async with connection:
        channel = await connection.channel()
        await channel.set_qos(prefetch_count=max_concurrent)

        dlx = await channel.declare_exchange(DLX_NAME, ExchangeType.DIRECT, durable=True)
        dlq = await channel.declare_queue(DLQ_NAME, durable=True)
        await dlq.bind(dlx, routing_key=DLQ_ROUTING_KEY)

        exchange = await channel.declare_exchange(EXCHANGE_NAME, ExchangeType.TOPIC, durable=True)
        queue = await channel.declare_queue(
            QUEUE_NAME,
            durable=True,
            arguments={
                "x-dead-letter-exchange": DLX_NAME,
                "x-dead-letter-routing-key": DLQ_ROUTING_KEY,
            },
        )
        await queue.bind(exchange, routing_key=ROUTING_KEY)
        response_queue = await channel.declare_queue(RESPONSE_QUEUE_NAME, durable=True)
        await response_queue.bind(exchange, routing_key=RESPONSE_ROUTING_KEY)
        logger.info(
            "OCR consumer started -- exchange: %s queue: %s max_concurrent: %d",
            EXCHANGE_NAME, QUEUE_NAME, max_concurrent,
        )

        async def on_message(msg: AbstractIncomingMessage) -> None:
            await _on_message(r, exchange, msg)

        await queue.consume(on_message)

        try:
            await asyncio.Future()  # run forever
        finally:
            await r.aclose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run())
