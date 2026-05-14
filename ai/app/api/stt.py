import uuid
import json
from typing import Optional
from fastapi import APIRouter, Form, UploadFile, File, HTTPException
from app.core.redis import get_redis, ping_redis
from app.core.config import settings
from app.core.constants import STT_JOB_TTL, STT_JOB_KEY_PREFIX, JobStatus
from app.schemas.stt import STTJobQueued, STTJobStatusResponse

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


@router.post("/audio", response_model=STTJobQueued)
async def audio(
    file: UploadFile = File(...),
    user_id: Optional[int] = Form(None),  # 웹훅 연동 시 Spring 백엔드로 전달하기 위해 수신
):
    if not file.content_type or not file.content_type.startswith("audio/"):
        raise HTTPException(status_code=422, detail="오디오 파일만 업로드 가능합니다.")

    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=422, detail="빈 파일입니다.")
    if len(audio_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="파일 크기는 25MB 이하여야 합니다.")

    job_id = f"stt_{uuid.uuid4().hex[:8]}"
    r = await get_redis()
    await r.setex(f"{STT_JOB_KEY_PREFIX}{job_id}", STT_JOB_TTL, json.dumps({"status": JobStatus.QUEUED}))
    await r.enqueue_job("process_stt", job_id, audio_bytes, user_id)

    return STTJobQueued(job_id=job_id)


@router.get("/status/{job_id}", response_model=STTJobStatusResponse)
async def status(job_id: str):
    r = await get_redis()
    raw = await r.get(f"{STT_JOB_KEY_PREFIX}{job_id}")
    if raw is None:
        raise HTTPException(status_code=404, detail="존재하지 않거나 만료된 job_id입니다.")
    data = json.loads(raw)
    return STTJobStatusResponse(job_id=job_id, **data)
