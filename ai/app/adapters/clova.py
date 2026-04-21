import httpx
from app.adapters.base import OCRAdapter
from app.schemas.ocr import OCRResult, OCRItem
from app.core.config import settings


class ClovaOCRAdapter(OCRAdapter):
    async def process(self, image: bytes) -> OCRResult:
        # TODO (Day 3~4): CLOVA Document OCR API 연동 구현
        # POST settings.CLOVA_API_URL with image bytes
        # Parse response → OCRResult
        raise NotImplementedError("CLOVA OCR 어댑터 구현 예정 (4/20~21)")
