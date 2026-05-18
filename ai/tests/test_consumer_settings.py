"""
Tests for OCR_CONCURRENT environment variable parsing and STT fixed concurrency.

STT prefetch_count is hardcoded to 1 (Whisper CUDA 단일 처리).
OCR_CONCURRENT env var controls prefetch_count (default 15).
"""
import asyncio
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app.worker.stt_consumer as stt_consumer
import app.worker.ocr_consumer as ocr_consumer


def _make_channel():
    ch = AsyncMock()
    queue = AsyncMock()
    queue.bind = AsyncMock()
    queue.consume = AsyncMock()
    ch.declare_exchange = AsyncMock(return_value=AsyncMock())
    ch.declare_queue = AsyncMock(return_value=queue)
    return ch


def _make_connection(channel):
    conn = AsyncMock()
    conn.__aenter__ = AsyncMock(return_value=conn)
    conn.__aexit__ = AsyncMock(return_value=False)
    conn.channel = AsyncMock(return_value=channel)
    return conn


class TestSttPrefetchCount(unittest.IsolatedAsyncioTestCase):
    """STT prefetch_count는 Whisper CUDA 단일 처리로 항상 1로 고정."""

    async def _run(self) -> AsyncMock:
        channel = _make_channel()
        conn = _make_connection(channel)
        redis_inst = AsyncMock()

        done = asyncio.get_running_loop().create_future()
        done.set_result(None)

        with patch("app.worker.stt_consumer.connect_robust", return_value=conn), \
             patch("app.worker.stt_consumer.Redis", return_value=redis_inst), \
             patch("app.worker.stt_consumer.start_metrics_server"), \
             patch("app.worker.stt_consumer.settings") as ms, \
             patch("asyncio.Future", return_value=done):
            ms.RABBITMQ_URL = "amqp://test"
            ms.AI_METRICS_PORT = 8000
            ms.AWS_S3_BUCKET = "test-bucket"
            await stt_consumer.run()

        return channel

    async def test_prefetch_is_always_1(self):
        channel = await self._run()
        channel.set_qos.assert_called_once_with(prefetch_count=1)


class TestOcrConcurrentEnvVar(unittest.IsolatedAsyncioTestCase):

    async def _run(self, concurrent_value: str | None) -> AsyncMock:
        channel = _make_channel()
        conn = _make_connection(channel)
        redis_inst = AsyncMock()

        done = asyncio.get_running_loop().create_future()
        done.set_result(None)

        env = {k: v for k, v in os.environ.items()}
        env.pop("OCR_CONCURRENT", None)
        if concurrent_value is not None:
            env["OCR_CONCURRENT"] = concurrent_value

        with patch.dict(os.environ, env, clear=True), \
             patch("app.worker.ocr_consumer.connect_robust", return_value=conn), \
             patch("app.worker.ocr_consumer.Redis", return_value=redis_inst), \
             patch("app.worker.ocr_consumer.start_metrics_server"), \
             patch("app.worker.ocr_consumer.settings") as ms, \
             patch("asyncio.Future", return_value=done):
            ms.RABBITMQ_URL = "amqp://test"
            ms.AI_METRICS_PORT = 8001
            ms.AWS_S3_BUCKET = "test-bucket"
            await ocr_consumer.run()

        return channel

    async def test_default_is_15(self):
        channel = await self._run(None)
        channel.set_qos.assert_called_once_with(prefetch_count=15)

    async def test_explicit_value(self):
        channel = await self._run("8")
        channel.set_qos.assert_called_once_with(prefetch_count=8)

    async def test_zero_clamps_to_1(self):
        channel = await self._run("0")
        channel.set_qos.assert_called_once_with(prefetch_count=1)

    async def test_negative_clamps_to_1(self):
        channel = await self._run("-1")
        channel.set_qos.assert_called_once_with(prefetch_count=1)

    async def test_invalid_value_defaults_to_15(self):
        channel = await self._run("bad_value")
        channel.set_qos.assert_called_once_with(prefetch_count=15)


class TestOcrQueueDeclaration(unittest.IsolatedAsyncioTestCase):
    """OCR 큐 선언 인수가 백엔드 RabbitMQConfig와 일치하는지 검증.

    x-dead-letter-routing-key 불일치가 PRECONDITION_FAILED를 유발하므로
    이 값이 변경되지 않도록 회귀 방지 테스트를 둔다.
    백엔드: OCR_DEAD_LETTER_ROUTING_KEY = OCR_ROUTING_KEY = "ocr.request.key"
    """

    async def _run(self) -> AsyncMock:
        channel = _make_channel()
        conn = _make_connection(channel)
        redis_inst = AsyncMock()

        done = asyncio.get_running_loop().create_future()
        done.set_result(None)

        with patch("app.worker.ocr_consumer.connect_robust", return_value=conn), \
             patch("app.worker.ocr_consumer.Redis", return_value=redis_inst), \
             patch("app.worker.ocr_consumer.start_metrics_server"), \
             patch("app.worker.ocr_consumer.settings") as ms, \
             patch("asyncio.Future", return_value=done):
            ms.RABBITMQ_URL = "amqp://test"
            ms.AI_METRICS_PORT = 8001
            ms.AWS_S3_BUCKET = "test-bucket"
            await ocr_consumer.run()

        return channel

    async def test_request_queue_dead_letter_routing_key(self):
        """x-dead-letter-routing-key가 백엔드와 동일한 'ocr.request.key'여야 한다."""
        channel = await self._run()
        declare_calls = channel.declare_queue.call_args_list
        request_queue_call = next(
            c for c in declare_calls if c[0][0] == "ocr.request.queue"
        )
        args = request_queue_call[1].get("arguments", {})
        self.assertEqual(args.get("x-dead-letter-routing-key"), "ocr.request.key")
        self.assertEqual(args.get("x-dead-letter-exchange"), "ai.ocr.dlx")


class TestSttQueueDeclaration(unittest.IsolatedAsyncioTestCase):
    """STT 큐 선언 인수가 백엔드 RabbitMQConfig와 일치하는지 검증.

    백엔드: STT_DEAD_LETTER_ROUTING_KEY = "stt.dead"
    """

    async def _run(self) -> AsyncMock:
        channel = _make_channel()
        conn = _make_connection(channel)
        redis_inst = AsyncMock()

        done = asyncio.get_running_loop().create_future()
        done.set_result(None)

        with patch("app.worker.stt_consumer.connect_robust", return_value=conn), \
             patch("app.worker.stt_consumer.Redis", return_value=redis_inst), \
             patch("app.worker.stt_consumer.start_metrics_server"), \
             patch("app.worker.stt_consumer.settings") as ms, \
             patch("asyncio.Future", return_value=done):
            ms.RABBITMQ_URL = "amqp://test"
            ms.AI_METRICS_PORT = 8000
            ms.AWS_S3_BUCKET = "test-bucket"
            await stt_consumer.run()

        return channel

    async def test_request_queue_dead_letter_routing_key(self):
        """x-dead-letter-routing-key가 백엔드와 동일한 'stt.dead'여야 한다."""
        channel = await self._run()
        declare_calls = channel.declare_queue.call_args_list
        request_queue_call = next(
            c for c in declare_calls if c[0][0] == "stt.request.queue"
        )
        args = request_queue_call[1].get("arguments", {})
        self.assertEqual(args.get("x-dead-letter-routing-key"), "stt.dead")
        self.assertEqual(args.get("x-dead-letter-exchange"), "ai.stt.dlx")


if __name__ == "__main__":
    unittest.main()
