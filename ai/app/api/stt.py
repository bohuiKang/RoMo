import json
from fastapi import APIRouter, HTTPException
from app.core.redis import get_redis, ping_redis
from app.core.config import settings
from app.core.constants import STT_JOB_KEY_PREFIX
from app.schemas.stt import STTJobStatusResponse

router = APIRouter(prefix="/stt", tags=["stt"])


@router.get("/health")
async def health():
    redis_ok = await ping_redis()
    return {
        "status": "ok" if redis_ok else "degraded",
        "model": settings.WHISPER_MODEL_NAME,
        "redis": "ok" if redis_ok else "unreachable",
    }


@router.get("/model")
async def model():
    return {"model": settings.WHISPER_MODEL_NAME, "engine": "faster-whisper"}


@router.get("/status/{job_id}", response_model=STTJobStatusResponse)
async def status(job_id: str):
    r = await get_redis()
    raw = await r.get(f"{STT_JOB_KEY_PREFIX}{job_id}")
    if raw is None:
        raise HTTPException(status_code=404, detail="존재하지 않거나 만료된 job_id입니다.")
    data = json.loads(raw)
    return STTJobStatusResponse(job_id=job_id, **data)
