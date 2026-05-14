import json
from typing import Optional
from arq import ArqRedis
from app.core.constants import STT_JOB_TTL, STT_JOB_KEY_PREFIX, JobStatus
from app.engines.whisper import WhisperSTTAdapter
import logging
import time

_adapter = WhisperSTTAdapter()
logger = logging.getLogger(__name__)


async def process_stt(ctx: dict, job_id: str, audio: bytes, user_id: Optional[int] = None) -> None:
    r: ArqRedis = ctx["redis"]
    key = f"{STT_JOB_KEY_PREFIX}{job_id}"
    started_at = time.perf_counter()

    await r.setex(key, STT_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        result = await _adapter.transcribe(audio)
        elapsed = round(time.perf_counter() - started_at, 2)
        logger.info("STT done job_id=%s user_id=%s elapsed=%.2fs", job_id, user_id, elapsed)
        await r.setex(key, STT_JOB_TTL, json.dumps({
            "status": JobStatus.DONE,
            "result": result.model_dump(mode="json"),
        }))
        # TODO: 백엔드 웹훅 연동 시 아래 주석 해제 후 notify_spring_webhook() 호출
        # await notify_spring_webhook(job_id=job_id, user_id=user_id, success=True, ...)
    except Exception as e:
        logger.exception("STT failed for job_id=%s user_id=%s", job_id, user_id)
        await r.setex(key, STT_JOB_TTL, json.dumps({
            "status": JobStatus.FAILED,
            "error": str(e),
        }))
        # TODO: 백엔드 웹훅 연동 시 아래 주석 해제 후 notify_spring_webhook() 호출
        # await notify_spring_webhook(job_id=job_id, user_id=user_id, success=False, ...)
