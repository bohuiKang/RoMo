import json
from arq import ArqRedis
from app.core.constants import STT_JOB_TTL, STT_JOB_KEY_PREFIX, JobStatus
from app.engines.whisper import WhisperSTTAdapter

_adapter = WhisperSTTAdapter()


async def process_stt(ctx: dict, job_id: str, audio: bytes) -> None:
    r: ArqRedis = ctx["redis"]
    key = f"{STT_JOB_KEY_PREFIX}{job_id}"

    await r.setex(key, STT_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        result = await _adapter.transcribe(audio)
        await r.setex(key, STT_JOB_TTL, json.dumps({
            "status": JobStatus.DONE,
            "result": result.model_dump(mode="json"),
        }))
    except Exception as e:
        await r.setex(key, STT_JOB_TTL, json.dumps({
            "status": JobStatus.FAILED,
            "error": str(e),
        }))
