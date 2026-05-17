"""
Tests for STT_CONCURRENT and OCR_CONCURRENT environment variable parsing.

Verifies that channel.set_qos(prefetch_count=N) is called with the value
derived from the env var, including default, clamping, and invalid-value cases.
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


class TestSttConcurrentEnvVar(unittest.IsolatedAsyncioTestCase):

    async def _run(self, concurrent_value: str | None) -> AsyncMock:
        channel = _make_channel()
        conn = _make_connection(channel)
        redis_inst = AsyncMock()

        done = asyncio.get_running_loop().create_future()
        done.set_result(None)

        env = {k: v for k, v in os.environ.items()}
        env.pop("STT_CONCURRENT", None)
        if concurrent_value is not None:
            env["STT_CONCURRENT"] = concurrent_value

        with patch.dict(os.environ, env, clear=True), \
             patch("app.worker.stt_consumer.connect_robust", return_value=conn), \
             patch("app.worker.stt_consumer.Redis", return_value=redis_inst), \
             patch("app.worker.stt_consumer.start_metrics_server"), \
             patch("app.worker.stt_consumer.settings") as ms, \
             patch("asyncio.Future", return_value=done):
            ms.RABBITMQ_URL = "amqp://test"
            ms.AI_METRICS_PORT = 8000
            ms.AWS_S3_BUCKET = "test-bucket"
            await stt_consumer.run()

        return channel

    async def test_default_is_1(self):
        channel = await self._run(None)
        channel.set_qos.assert_called_once_with(prefetch_count=1)

    async def test_explicit_value(self):
        channel = await self._run("4")
        channel.set_qos.assert_called_once_with(prefetch_count=4)

    async def test_zero_clamps_to_1(self):
        channel = await self._run("0")
        channel.set_qos.assert_called_once_with(prefetch_count=1)

    async def test_negative_clamps_to_1(self):
        channel = await self._run("-5")
        channel.set_qos.assert_called_once_with(prefetch_count=1)

    async def test_invalid_value_defaults_to_1(self):
        channel = await self._run("not_a_number")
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


if __name__ == "__main__":
    unittest.main()
