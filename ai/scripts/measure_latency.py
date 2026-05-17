"""
Consumer latency measurement script.

Publishes N test messages to each consumer queue and measures
round-trip time via Redis job status polling.

Usage:
    python scripts/measure_latency.py --consumer ocr --count 5
    python scripts/measure_latency.py --consumer stt --count 3
    python scripts/measure_latency.py --consumer all --count 5
"""
import argparse
import asyncio
import json
import statistics
import time
import uuid

import os

import aio_pika
import redis.asyncio as aioredis

RABBITMQ_URL = os.environ["RABBITMQ_URL"]
REDIS_HOST = os.environ.get("REDIS_HOST", "localhost")
REDIS_PORT = int(os.environ.get("REDIS_PORT", "6379"))

OCR_EXCHANGE = "ocr.exchange"
OCR_ROUTING_KEY = "ocr.request.key"
OCR_JOB_KEY_PREFIX = "ocr:job:"

STT_EXCHANGE = "ai.stt.exchange"
STT_ROUTING_KEY = "stt.request"
STT_JOB_KEY_PREFIX = "stt:job:"

POLL_INTERVAL = 0.2
TIMEOUT_SEC = 120


async def _wait_for_job(r: aioredis.Redis, key: str) -> tuple[str, dict]:
    deadline = time.monotonic() + TIMEOUT_SEC
    while time.monotonic() < deadline:
        raw = await r.get(key)
        if raw:
            data = json.loads(raw)
            status = data.get("status")
            if status in ("done", "failed"):
                return status, data
        await asyncio.sleep(POLL_INTERVAL)
    return "timeout", {}


async def _publish(channel: aio_pika.Channel, exchange_name: str, routing_key: str, body: dict) -> None:
    exchange = await channel.declare_exchange(exchange_name, aio_pika.ExchangeType.TOPIC, durable=True)
    await exchange.publish(
        aio_pika.Message(
            body=json.dumps(body).encode(),
            content_type="application/json",
            delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
        ),
        routing_key=routing_key,
    )


async def measure_consumer(
    consumer: str,
    count: int,
    r: aioredis.Redis,
    channel: aio_pika.Channel,
    dummy_s3_key: str,
) -> list[float]:
    if consumer == "ocr":
        exchange_name = OCR_EXCHANGE
        routing_key = OCR_ROUTING_KEY
        key_prefix = OCR_JOB_KEY_PREFIX
    else:
        exchange_name = STT_EXCHANGE
        routing_key = STT_ROUTING_KEY
        key_prefix = STT_JOB_KEY_PREFIX

    latencies: list[float] = []

    for i in range(count):
        job_id = f"bench_{consumer}_{uuid.uuid4().hex[:8]}"
        key = f"{key_prefix}{job_id}"
        if consumer == "stt":
            s3_field = "audioS3Key"
        else:
            s3_field = "s3Keys"
            dummy_s3_key = [dummy_s3_key] if isinstance(dummy_s3_key, str) else dummy_s3_key
        body = {
            "jobId": job_id,
            s3_field: dummy_s3_key,
            "requesterId": None,
            "enqueuedAt": int(time.time() * 1000),
        }

        sent_at = time.monotonic()
        await _publish(channel, exchange_name, routing_key, body)
        status, _ = await _wait_for_job(r, key)
        elapsed = time.monotonic() - sent_at

        latencies.append(elapsed)
        print(f"  [{consumer}] job {i + 1}/{count}: {status} in {elapsed:.3f}s")

    return latencies


def _report(consumer: str, latencies: list[float]) -> None:
    if not latencies:
        return
    print(f"\n--- {consumer.upper()} consumer ({len(latencies)} jobs) ---")
    print(f"  mean:   {statistics.mean(latencies):.3f}s")
    print(f"  median: {statistics.median(latencies):.3f}s")
    if len(latencies) > 1:
        print(f"  stdev:  {statistics.stdev(latencies):.3f}s")
    print(f"  min:    {min(latencies):.3f}s")
    print(f"  max:    {max(latencies):.3f}s")


async def main(consumers: list[str], count: int, dummy_s3_key: str) -> None:
    r = aioredis.Redis(host=REDIS_HOST, port=REDIS_PORT, decode_responses=True)
    connection = await aio_pika.connect_robust(RABBITMQ_URL)

    async with connection:
        channel = await connection.channel()

        for consumer in consumers:
            print(f"\nMeasuring {consumer} consumer ({count} jobs, s3_key={dummy_s3_key})...")
            latencies = await measure_consumer(consumer, count, r, channel, dummy_s3_key)
            _report(consumer, latencies)

    await r.aclose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Consumer latency benchmark")
    parser.add_argument("--consumer", choices=["ocr", "stt", "all"], default="all")
    parser.add_argument("--count", type=int, default=5, help="Number of jobs per consumer")
    parser.add_argument("--s3-key", default="test/sample.jpg", help="S3 key for the test asset")
    args = parser.parse_args()

    targets = ["ocr", "stt"] if args.consumer == "all" else [args.consumer]
    asyncio.run(main(targets, args.count, args.s3_key))
