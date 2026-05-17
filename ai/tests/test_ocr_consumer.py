import json
import sys
import unittest
from contextlib import asynccontextmanager
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.worker.ocr_consumer import _on_message


def _make_message(body: dict | None = None, raw: bytes | None = None) -> MagicMock:
    msg = MagicMock()
    msg.body = raw if raw is not None else json.dumps(body).encode()

    @asynccontextmanager
    async def mock_process(requeue=False):
        yield

    msg.process = mock_process
    return msg


class TestOcrConsumerOnMessage(unittest.IsolatedAsyncioTestCase):

    async def test_malformed_json_discards_with_metric(self):
        msg = _make_message(raw=b"not-valid-json{{")
        r, exchange = AsyncMock(), AsyncMock()

        with patch("app.worker.ocr_consumer.observe_message_discarded") as m:
            await _on_message(r, exchange, msg)

        m.assert_called_once_with("ocr_consumer", "malformed_json")
        exchange.publish.assert_not_called()

    async def test_missing_job_id_discards_with_metric(self):
        msg = _make_message({"s3Keys": ["images/receipt.jpg"]})
        r, exchange = AsyncMock(), AsyncMock()

        with patch("app.worker.ocr_consumer.observe_message_discarded") as m:
            await _on_message(r, exchange, msg)

        m.assert_called_once_with("ocr_consumer", "missing_job_id")
        exchange.publish.assert_not_called()

    async def test_empty_job_id_discards_with_metric(self):
        msg = _make_message({"jobId": "  ", "s3Keys": ["images/receipt.jpg"]})
        r, exchange = AsyncMock(), AsyncMock()

        with patch("app.worker.ocr_consumer.observe_message_discarded") as m:
            await _on_message(r, exchange, msg)

        m.assert_called_once_with("ocr_consumer", "missing_job_id")

    async def test_missing_s3keys_publishes_failure_and_returns(self):
        msg = _make_message({"jobId": "ocr_abc123"})
        r, exchange = AsyncMock(), AsyncMock()

        with patch("app.worker.ocr_consumer._publish_ocr_result", new_callable=AsyncMock) as mock_pub, \
             patch("app.worker.ocr_consumer._process", new_callable=AsyncMock) as mock_proc:
            await _on_message(r, exchange, msg)

        mock_pub.assert_called_once()
        payload = mock_pub.call_args[0][1]
        self.assertEqual(payload["jobId"], "ocr_abc123")
        self.assertFalse(payload["success"])
        self.assertEqual(payload["taskType"], "OCR")
        mock_proc.assert_not_called()

    async def test_missing_s3keys_publish_failure_raises_for_nack(self):
        msg = _make_message({"jobId": "ocr_abc123"})
        r, exchange = AsyncMock(), AsyncMock()

        with patch("app.worker.ocr_consumer._publish_ocr_result", side_effect=Exception("broker down")):
            with self.assertRaises(Exception, msg="broker down"):
                await _on_message(r, exchange, msg)

    async def test_s3key_fallback_accepted(self):
        """s3Key(단수) 필드도 허용되어야 합니다."""
        msg = _make_message({"jobId": "ocr_abc123", "s3Key": "images/receipt.jpg"})
        r, exchange = AsyncMock(), AsyncMock()

        with patch("app.worker.ocr_consumer._process", new_callable=AsyncMock) as mock_proc:
            await _on_message(r, exchange, msg)

        mock_proc.assert_called_once()
        _, _, job_id, s3_keys, *_ = mock_proc.call_args[0]
        self.assertEqual(job_id, "ocr_abc123")
        self.assertEqual(s3_keys, ["images/receipt.jpg"])

    async def test_valid_message_calls_process(self):
        msg = _make_message({"jobId": "ocr_abc123", "s3Keys": ["images/a.jpg", "images/b.jpg"]})
        r, exchange = AsyncMock(), AsyncMock()

        with patch("app.worker.ocr_consumer._process", new_callable=AsyncMock) as mock_proc:
            await _on_message(r, exchange, msg)

        mock_proc.assert_called_once()
        _, _, job_id, s3_keys, *_ = mock_proc.call_args[0]
        self.assertEqual(job_id, "ocr_abc123")
        self.assertEqual(s3_keys, ["images/a.jpg", "images/b.jpg"])

    async def test_spring_class_field_stripped(self):
        """Spring GenericJackson2JsonRedisSerializer가 붙이는 @class 필드가 제거되어야 합니다."""
        msg = _make_message({
            "@class": "com.romo.expense.dto.OcrRequestMessage",
            "jobId": "ocr_abc123",
            "s3Keys": ["images/receipt.jpg"],
        })
        r, exchange = AsyncMock(), AsyncMock()

        with patch("app.worker.ocr_consumer._process", new_callable=AsyncMock) as mock_proc:
            await _on_message(r, exchange, msg)

        mock_proc.assert_called_once()


if __name__ == "__main__":
    unittest.main()
