"""
동시성 검증 스크립트

실행:
    cd S14P31F204/ai
    python tests/test_concurrent.py

전제: Redis가 localhost:6379에서 동작 중이어야 함
      (없으면: docker run -p 6379:6379 redis:7-alpine)

기대 결과:
    - OCR_CONCURRENT=2, N_JOBS=4 기준
    - concurrent: 2개씩 묶어 처리 → 총 소요 ≈ FAKE_DELAY * 2
    - serial이었다면 총 소요 ≈ FAKE_DELAY * 4
"""

import asyncio
import json
import logging
import os
import sys
import time
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s.%(msecs)03d  %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("test_concurrent")

FAKE_DELAY = 2.0   # Gemini 처리 시간 시뮬레이션 (초)
N_JOBS = 4
REDIS_HOST = os.environ.get("REDIS_HOST", "localhost")
REDIS_PORT = int(os.environ.get("REDIS_PORT", "6379"))
QUEUE_KEY = "ocr:request:queue"


async def _push_fake_jobs() -> None:
    from redis.asyncio import Redis

    r = Redis(host=REDIS_HOST, port=REDIS_PORT, decode_responses=True)
    await r.delete(QUEUE_KEY)
    for i in range(N_JOBS):
        msg = json.dumps({
            "jobId": f"test-job-{i}",
            "s3Key": f"test/receipt_{i}.jpg",
            "requesterId": 100 + i,
            "enqueuedAt": time.time(),
        })
        await r.rpush(QUEUE_KEY, msg)
    logger.info("Redis에 %d개 테스트 job push 완료", N_JOBS)
    await r.aclose()


async def main() -> None:
    import app.worker.ocr_consumer  # patch 전에 명시적 import 필요

    fake_result = MagicMock()
    fake_result.model_dump.return_value = {"merchant_name": "테스트가게", "total_amount": 9900}
    fake_result.elapsed_sec = FAKE_DELAY
    fake_result.category = "food"
    fake_result.ocr_engine = "gemini"
    fake_result.ocr_confidence = 0.95
    fake_result.ocr_model = "test-model"

    job_start_times: list[float] = []
    job_end_times: list[float] = []

    async def slow_gemini(image_bytes: bytes):
        t = time.time()
        job_start_times.append(t)
        logger.info("  [GEMINI] 호출 시작 (%.3f)", t)
        await asyncio.sleep(FAKE_DELAY)
        job_end_times.append(time.time())
        logger.info("  [GEMINI] 호출 완료 (%.1fs 경과)", time.time() - t)
        return fake_result

    mock_settings = MagicMock()
    mock_settings.REDIS_HOST = REDIS_HOST
    mock_settings.REDIS_PORT = REDIS_PORT
    mock_settings.AI_METRICS_PORT = 19999
    mock_settings.AWS_S3_BUCKET = "test-bucket"

    with (
        patch("app.worker.ocr_consumer.settings", mock_settings),
        patch("app.worker.ocr_consumer._download_from_s3", new_callable=AsyncMock) as mock_s3,
        patch("app.worker.ocr_consumer._adapter") as mock_adapter,
        patch("app.worker.ocr_consumer.notify_spring_webhook", new_callable=AsyncMock),
        patch("app.worker.ocr_consumer.start_metrics_server"),
        patch("app.worker.ocr_consumer.observe_ocr_job_success"),
        patch("app.worker.ocr_consumer.observe_ocr_job_failure"),
        patch("app.worker.ocr_consumer.observe_ocr_queue_wait"),
    ):
        mock_s3.return_value = b"fake_image_bytes"
        mock_adapter.process = slow_gemini

        await _push_fake_jobs()

        from app.worker.ocr_consumer import run

        os.environ.setdefault("OCR_CONCURRENT", "2")
        concurrent = int(os.environ["OCR_CONCURRENT"])
        logger.info("=== consumer 시작 (OCR_CONCURRENT=%d) ===", concurrent)

        t0 = time.time()
        run_timeout = FAKE_DELAY * (N_JOBS / concurrent + 1) + 3
        try:
            await asyncio.wait_for(run(), timeout=run_timeout)
        except (asyncio.TimeoutError, asyncio.CancelledError):
            pass

        elapsed = time.time() - t0
        logger.info("=== consumer 종료: 총 %.2f초 ===", elapsed)

        # ── 결과 분석 ─────────────────────────────────────────
        serial_expected = FAKE_DELAY * N_JOBS
        concurrent_expected = FAKE_DELAY * (N_JOBS / concurrent)

        # 실제 처리 시간 = 첫 job 시작 ~ 마지막 job 완료 (BLPOP idle 대기 제외)
        if job_start_times and job_end_times:
            processing_elapsed = max(job_end_times) - min(job_start_times)
        else:
            processing_elapsed = elapsed

        first_gap = job_start_times[1] - job_start_times[0] if len(job_start_times) >= 2 else None
        overlap = first_gap is not None and first_gap < FAKE_DELAY * 0.5

        print()
        print("=" * 50)
        print(f"  N_JOBS={N_JOBS}, OCR_CONCURRENT={concurrent}")
        print(f"  FAKE_DELAY={FAKE_DELAY}s per job")
        print(f"  serial 예상:           {serial_expected:.1f}s")
        print(f"  concurrent 예상:       {concurrent_expected:.1f}s")
        print(f"  실제 처리 시간:        {processing_elapsed:.2f}s  (BLPOP idle 제외)")
        print(f"  총 소요 (idle 포함):   {elapsed:.2f}s")
        if first_gap is not None:
            print(f"  첫 두 job 시작 간격:   {first_gap:.3f}s")
        print()
        if overlap and processing_elapsed < serial_expected * 0.75:
            print("  ✓ 동시성 확인: 여러 job이 병렬로 처리됨")
        else:
            print("  ✗ 동시성 미확인: serial에 가까운 실행")
        print("=" * 50)


if __name__ == "__main__":
    asyncio.run(main())
