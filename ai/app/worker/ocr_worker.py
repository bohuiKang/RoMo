import json
from arq import ArqRedis
from app.core.config import settings
from app.core.constants import OCR_JOB_TTL, OCR_JOB_KEY_PREFIX, JobStatus
from app.engines.gemini import GeminiVisionOCRAdapter

_adapter = GeminiVisionOCRAdapter()


async def process_ocr(ctx: dict, job_id: str, image: bytes) -> None:
    r: ArqRedis = ctx["redis"]
    key = f"{OCR_JOB_KEY_PREFIX}{job_id}"

    await r.setex(key, OCR_JOB_TTL, json.dumps({"status": JobStatus.PROCESSING}))
    try:
        result = await _adapter.process(image)
        await r.setex(key, OCR_JOB_TTL, json.dumps({
            "status": JobStatus.DONE,
            "result": result.model_dump(mode="json"),
        }))
    except Exception as e:
        await r.setex(key, OCR_JOB_TTL, json.dumps({
            "status": JobStatus.FAILED,
            "error": str(e),
        }))


class WorkerSettings:
    functions = [process_ocr]
    redis_settings = {
        "host": settings.REDIS_HOST,
        "port": settings.REDIS_PORT,
    }
    job_timeout = 30
