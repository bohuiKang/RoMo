import json
import google.generativeai as genai
from app.engines.base import OCRAdapter
from app.schemas.ocr import OCRResult, OCRItem
from app.core.config import settings

_PROMPT = """이 영수증 이미지에서 다음 정보를 JSON으로 추출해주세요.
반드시 아래 형식만 반환하고 다른 텍스트는 포함하지 마세요.

{
  "merchant_name": "가맹점명",
  "total_amount": 정수(원),
  "date": "YYYY-MM-DD 또는 null",
  "items": [{"name": "품목명", "price": 정수, "quantity": 정수}],
  "confidence": 0.0~1.0,
  "raw_text": "원시 텍스트"
}

주의사항:
- 금액은 반드시 정수(쉼표·원 단위 제거)
- 7과 1, 0과 6 혼동 주의
- 총액을 찾을 수 없으면 items 합계로 계산
- 가맹점명 불분명 시 추정값 반환"""


class GeminiVisionOCRAdapter(OCRAdapter):
    def __init__(self):
        genai.configure(api_key=settings.GEMINI_API_KEY)
        self._model = genai.GenerativeModel("gemini-2.5-flash")

    async def process(self, image: bytes) -> OCRResult:
        import asyncio
        import PIL.Image
        import io

        img = PIL.Image.open(io.BytesIO(image))
        response = await asyncio.to_thread(
            self._model.generate_content, [_PROMPT, img]
        )
        raw = response.text.strip().removeprefix("```json").removesuffix("```").strip()
        data = json.loads(raw)

        items = [OCRItem(**item) for item in data.get("items", [])]
        total = data.get("total_amount", sum(i.price * i.quantity for i in items))
        confidence = float(data.get("confidence", 0.0))

        warning = None
        if items and total != sum(i.price * i.quantity for i in items):
            warning = "품목 합계와 총액이 일치하지 않습니다."

        return OCRResult(
            merchant_name=data.get("merchant_name", ""),
            total_amount=total,
            date=data.get("date"),
            items=items,
            ocr_engine="GEMINI_VISION",
            ocr_confidence=confidence,
            raw_text=data.get("raw_text", ""),
            warning=warning,
            require_recheck=confidence < 0.7,
        )
