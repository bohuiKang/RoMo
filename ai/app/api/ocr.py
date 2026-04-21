from fastapi import APIRouter, UploadFile, File, HTTPException
from app.core.config import settings
from app.schemas.ocr import OCRResult
from app.adapters.clova import ClovaOCRAdapter

router = APIRouter(prefix="/ocr", tags=["ocr"])

_adapters = {
    "CLOVA": ClovaOCRAdapter,
}


def get_adapter():
    adapter_cls = _adapters.get(settings.OCR_ENGINE)
    if adapter_cls is None:
        raise HTTPException(status_code=503, detail=f"OCR 엔진 미지원: {settings.OCR_ENGINE}")
    return adapter_cls()


@router.get("/health")
async def health():
    return {"status": "ok", "ocr_engine": settings.OCR_ENGINE}


@router.get("/engine")
async def engine():
    return {"ocr_engine": settings.OCR_ENGINE}


@router.post("/receipt", response_model=OCRResult)
async def receipt(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=422, detail="이미지 파일만 업로드 가능합니다.")

    image_bytes = await file.read()
    adapter = get_adapter()
    try:
        result = await adapter.process(image_bytes)
    except NotImplementedError as e:
        raise HTTPException(status_code=503, detail=str(e))
    return result
