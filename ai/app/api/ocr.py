import uuid
import json
import time
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.core.config import settings
from app.core.redis import get_redis, ping_redis
from app.core.constants import OCR_JOB_TTL, OCR_JOB_KEY_PREFIX, JobStatus
from app.core.metrics import observe_ocr_request
from app.schemas.ocr import JobQueued, JobStatusResponse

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


@router.post("/receipt", response_model=JobQueued)
async def receipt(files: list[UploadFile] = File(...)):
    images_bytes = []
    total_size = 0
    for file in files:
        if not file.content_type or not file.content_type.startswith("image/"):
            raise HTTPException(status_code=422, detail="이미지 파일만 업로드 가능합니다.")
        
        image_bytes = await file.read()
        if not image_bytes:
            raise HTTPException(status_code=422, detail="빈 파일이 포함되어 있습니다.")
            
        total_size += len(image_bytes)
        if total_size > 10 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="전체 파일 크기의 합은 10MB 이하여야 합니다.")
            
        images_bytes.append(image_bytes)

    if not images_bytes:
        raise HTTPException(status_code=422, detail="업로드된 파일이 없습니다.")

    job_id = f"ocr_{uuid.uuid4().hex[:8]}"
    r = await get_redis()
    await r.setex(f"{OCR_JOB_KEY_PREFIX}{job_id}", OCR_JOB_TTL, json.dumps({"status": JobStatus.QUEUED}))
    await r.enqueue_job("process_ocr", job_id, images_bytes, enqueued_at=time.time())
    observe_ocr_request()

    return JobQueued(job_id=job_id)


@router.get("/status/{job_id}", response_model=JobStatusResponse)
async def status(job_id: str):
    r = await get_redis()
    raw = await r.get(f"{OCR_JOB_KEY_PREFIX}{job_id}")
    if raw is None:
        raise HTTPException(status_code=404, detail="존재하지 않거나 만료된 job_id입니다.")
    data = json.loads(raw)
    return JobStatusResponse(job_id=job_id, **data)
