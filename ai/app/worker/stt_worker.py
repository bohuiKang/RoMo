import json
from arq import ArqRedis
from app.core.constants import STT_JOB_TTL, STT_JOB_KEY_PREFIX, JobStatus
from app.engines.whisper import WhisperSTTAdapter
# 예외 발생 시 로그 확인을 위한 모듈 import
import logging
import time

_adapter = WhisperSTTAdapter()
logger = logging.getLogger(__name__)


async def process_stt(ctx: dict, job_id: str, audio: bytes) -> None:
    r: ArqRedis = ctx["redis"]
    key = f"{STT_JOB_KEY_PREFIX}{job_id}"
    started_at = time.perf_counter()

    await r.setex(key, STT_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        result = await _adapter.transcribe(audio)
        elapsed = round(time.perf_counter() - started_at, 2)
        logger.info("STT done job_id=%s elapsed=%.2fs", job_id, elapsed)
        await r.setex(key, STT_JOB_TTL, json.dumps({
            # 측정 시간은 log로만 넘기고 실제 값으로 넘기지는 않음
            "status": JobStatus.DONE,
            "result": result.model_dump(mode="json"),
        }))
    except Exception as e:
        logger.exception("STT failed for job_id=%s", job_id)
        await r.setex(key, STT_JOB_TTL, json.dumps({
            "status": JobStatus.FAILED,
            "error": str(e),
        }))
