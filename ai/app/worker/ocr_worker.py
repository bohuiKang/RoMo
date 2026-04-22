import json
from arq import ArqRedis
from app.core.config import settings
from app.engines.gemini import GeminiVisionOCRAdapter

OCR_JOB_TTL = 600  # 10분
_adapter = GeminiVisionOCRAdapter()


async def process_ocr(ctx: dict, job_id: str, image: bytes) -> None:
    r: ArqRedis = ctx["redis"]
    key = f"ocr:job:{job_id}"

    await r.setex(key, OCR_JOB_TTL, json.dumps({"status": "processing"}))
    try:
        result = await _adapter.process(image)
        await r.setex(key, OCR_JOB_TTL, json.dumps({
            "status": "done",
            "result": result.model_dump(mode="json"),
        }))
    except Exception as e:
        await r.setex(key, OCR_JOB_TTL, json.dumps({
            "status": "failed",
            "error": str(e),
        }))


class WorkerSettings:
    functions = [process_ocr]
    redis_settings = {
        "host": settings.REDIS_HOST,
        "port": settings.REDIS_PORT,
    }
    job_timeout = 30  # GEMINI_VISION 기준 30초 타임아웃
