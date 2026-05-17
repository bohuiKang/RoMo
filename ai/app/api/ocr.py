import json
from fastapi import APIRouter, HTTPException
from app.core.config import settings
from app.core.redis import get_redis, ping_redis
from app.core.constants import OCR_JOB_KEY_PREFIX
from app.schemas.ocr import JobStatusResponse

router = APIRouter(prefix="/ocr", tags=["ocr"])


@router.get("/health")
async def health():
    redis_ok = await ping_redis()
    return {
        "status": "ok" if redis_ok else "degraded",
        "ocr_engine": settings.OCR_ENGINE,
        "redis": "ok" if redis_ok else "unreachable",
    }


@router.get("/engine")
async def engine():
    return {"ocr_engine": settings.OCR_ENGINE}


@router.get("/status/{job_id}", response_model=JobStatusResponse)
async def status(job_id: str):
    r = await get_redis()
    raw = await r.get(f"{OCR_JOB_KEY_PREFIX}{job_id}")
    if raw is None:
        raise HTTPException(status_code=404, detail="존재하지 않거나 만료된 job_id입니다.")
    data = json.loads(raw)
    return JobStatusResponse(job_id=job_id, **data)
