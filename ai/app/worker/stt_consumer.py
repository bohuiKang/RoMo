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
from app.core.constants import STT_JOB_KEY_PREFIX, STT_JOB_TTL, JobStatus
from app.core.metrics import (
    observe_message_discarded,
    observe_stt_job_failure,
    observe_stt_job_success,
    observe_stt_queue_wait,
    start_metrics_server,
)
from app.engines.whisper import WhisperSTTAdapter

logger = logging.getLogger(__name__)

EXCHANGE_NAME = "ai.stt.exchange"
QUEUE_NAME = "stt.request.queue"
ROUTING_KEY = "stt.request"
RESPONSE_QUEUE_NAME = "stt.response.queue"
RESPONSE_ROUTING_KEY = "stt.response"
DLX_NAME = "ai.stt.dlx"
DLQ_NAME = "stt.dlq"
DLQ_ROUTING_KEY = "stt.dead"

_adapter = WhisperSTTAdapter()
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


async def _publish_stt_result(response_exchange, payload: dict) -> None:
    await response_exchange.publish(
        Message(
            json.dumps(payload, ensure_ascii=False).encode(),
            content_type="application/json",
            delivery_mode=DeliveryMode.PERSISTENT,
        ),
        routing_key=RESPONSE_ROUTING_KEY,
    )


async def _process(
    r: Redis,
    response_exchange,
    job_id: str,
    s3_key: str,
    requester_id: int | None,
    enqueued_at: float | None = None,
) -> None:
    key = f"{STT_JOB_KEY_PREFIX}{job_id}"
    started_at = time.perf_counter()
    queue_wait_sec = time.time() - enqueued_at if enqueued_at else None
    observe_stt_queue_wait("stt_consumer", queue_wait_sec)
    logger.info(
        "[STT-TIMELINE] ai queue_dequeued job_id=%s requester_id=%s at=%s epoch_ms=%d queue_wait_sec=%s",
        job_id,
        requester_id,
        time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        int(time.time() * 1000),
        round(queue_wait_sec, 3) if queue_wait_sec is not None else None,
    )

    await r.setex(key, STT_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        audio_bytes = await _download_from_s3(s3_key)
        s3_elapsed_sec = round(time.perf_counter() - started_at, 3)
        audio_kb = len(audio_bytes) / 1024
        logger.info("[STT] s3_ready job_id=%s audio_kb=%.1f s3_sec=%.3f", job_id, audio_kb, s3_elapsed_sec)

        result = await _adapter.transcribe(audio_bytes)
        elapsed_sec = round(time.perf_counter() - started_at, 3)
        infer_sec = round(elapsed_sec - s3_elapsed_sec, 3)
        logger.info(
            "[STT] done job_id=%s total_sec=%.3f infer_sec=%.3f items=%d total=%.0f confidence=%.2f",
            job_id, elapsed_sec, infer_sec, len(result.items), result.total_amount, result.confidence,
        )

        result_payload = result.model_dump(mode="json")
        await r.setex(key, STT_JOB_TTL, json.dumps({"status": JobStatus.DONE, "result": result_payload}))
        await _publish_stt_result(
            response_exchange,
            {
                "jobId": job_id,
                "success": True,
                "rawText": json.dumps(result_payload, ensure_ascii=False),
                "category": None,
                "sttConfidence": result.confidence,
                "modelUsed": settings.WHISPER_MODEL_NAME,
                "elapsedSec": elapsed_sec,
                "taskType": "STT",
            },
        )
        logger.info("[STT] published job_id=%s success=True total_sec=%.3f", job_id, elapsed_sec)
        observe_stt_job_success("stt_consumer", elapsed_sec)
    except Exception as e:
        elapsed_sec = round(time.perf_counter() - started_at, 3)
        await r.setex(key, STT_JOB_TTL, json.dumps({"status": JobStatus.FAILED, "error": str(e)}))
        try:
            await _publish_stt_result(
                response_exchange,
                {
                    "jobId": job_id,
                    "success": False,
                    "rawText": json.dumps({"error": str(e)}, ensure_ascii=False),
                    "elapsedSec": elapsed_sec,
                    "taskType": "STT",
                },
            )
        except Exception:
            logger.exception("Failed to publish STT failure result. job_id=%s", job_id)
        observe_stt_job_failure("stt_consumer", elapsed_sec)
        logger.exception("STT failed for job_id=%s", job_id)
        raise  # nack -> DLQ


async def _on_message(r: Redis, response_exchange, message: AbstractIncomingMessage) -> None:
    async with message.process(requeue=False):
        raw = message.body.decode()
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError:
            logger.error("Malformed JSON, skipping: %.200s", raw)
            observe_message_discarded("stt_consumer", "malformed_json")
            return  # ack -- unprocessable message, discard
        msg.pop("@class", None)  # Spring GenericJackson2JsonRedisSerializer type field
        job_id = msg.get("jobId")
        s3_key = msg.get("audioS3Key") or msg.get("s3Key")
        if job_id is None or not str(job_id).strip():
            logger.error("Missing jobId, skipping: %.200s", raw)
            observe_message_discarded("stt_consumer", "missing_job_id")
            return  # ack -- jobId 없으면 백엔드에 실패 통지 불가
        if s3_key is None or not str(s3_key).strip():
            logger.error(
                "Missing audioS3Key/s3Key, publishing failure. jobId=%s audioS3Key=%s s3Key=%s",
                job_id, msg.get("audioS3Key"), msg.get("s3Key"),
            )
            try:
                await _publish_stt_result(
                    response_exchange,
                    {
                        "jobId": job_id,
                        "success": False,
                        "rawText": json.dumps({"error": "missing audioS3Key"}, ensure_ascii=False),
                        "elapsedSec": 0.0,
                        "taskType": "STT",
                    },
                )
                return
            except Exception:
                logger.exception("Failed to publish missing-s3key failure result. job_id=%s", job_id)
                raise  # nack -> DLQ
        enqueued_at = _parse_enqueued_at(msg.get("enqueuedAt", msg.get("enqueued_at")))
        await _process(r, response_exchange, job_id, s3_key, msg.get("requesterId"), enqueued_at)


async def run() -> None:
    if not settings.RABBITMQ_URL:
        raise RuntimeError("RABBITMQ_URL is required")
    start_metrics_server(settings.AI_METRICS_PORT, "stt_consumer", consumer_type="stt")
    if not settings.AWS_S3_BUCKET:
        logger.warning("AWS_S3_BUCKET is not set -- S3 downloads will fail")

    max_concurrent = 3  # Whisper는 CUDA 집중 작업으로 단일 처리

    r = Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, decode_responses=True)
    connection = await connect_robust(settings.RABBITMQ_URL)

    async with connection:
        channel = await connection.channel()
        await channel.set_qos(prefetch_count=max_concurrent)

        # DLX/DLQ -- receives nack(requeue=False) messages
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
        logger.info("STT consumer started -- exchange: %s queue: %s max_concurrent: %d", EXCHANGE_NAME, QUEUE_NAME, max_concurrent)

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
