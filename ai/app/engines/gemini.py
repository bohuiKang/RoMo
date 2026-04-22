import io
import json
import asyncio

import PIL.Image
import google.generativeai as genai
from google.generativeai.types import GenerationConfig

from app.engines.base import OCRAdapter
from app.schemas.ocr import OCRResult, OCRItem
from app.core.config import settings

# 신뢰도 계산에 사용할 필수 필드
_CONFIDENCE_FIELDS = ["merchant_name", "date", "time", "total_amount", "business_number"]


def _calc_confidence(parsed: dict) -> float:
    """필수 필드 채움률로 OCR 신뢰도를 계산 (0.0 ~ 1.0)"""
    filled = sum(1 for f in _CONFIDENCE_FIELDS if parsed.get(f))
    return round(filled / len(_CONFIDENCE_FIELDS), 2)


# JSON Schema 강제 모드: 모델이 이 스키마에 맞는 토큰만 샘플링
# → 마크다운 코드블록 wrap, 자연어 전환 불필요
_RESPONSE_SCHEMA = {
    "type": "object",
    "properties": {
        "merchant_name":   {"type": "string",  "nullable": True},
        "category":        {"type": "string",  "nullable": True},
        "date":            {"type": "string",  "nullable": True},
        "time":            {"type": "string",  "nullable": True},
        "total_amount":    {"type": "integer", "nullable": True},
        "business_number": {"type": "string",  "nullable": True},
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name":     {"type": "string"},
                    "price":    {"type": "integer"},
                    "quantity": {"type": "integer"},
                },
                "required": ["name", "price", "quantity"],
            },
        },
    },
    "required": ["merchant_name", "date", "time", "total_amount", "business_number", "items"],
}

_PROMPT = """영수증 이미지에서 아래 필드를 추출하세요.

- merchant_name: 가맹점(상호)명 (없으면 null)
- category: merchant_name과 items를 보고 판단하여 "숙박", "항공", "교통", "관광", "식비", "쇼핑" 중 하나로 작성 (없으면 null)
- date: 날짜 (YYYY-MM-DD, 없으면 null)
- time: 시간 (HH:MM, 없으면 null)
- total_amount: 최종 실결제 금액 (정수, 없으면 null)
- business_number: 사업자등록번호 (XXX-XX-XXXXX, 없으면 null)
- items: 상품 목록, 각 항목은 name(정제된 상품명), price(할인 적용된 단가), quantity(수량, 없으면 1)"""


class GeminiVisionOCRAdapter(OCRAdapter):
    def __init__(self):
        genai.configure(api_key=settings.GEMINI_API_KEY)
        generation_config = GenerationConfig(
            response_mime_type="application/json",
            response_schema=_RESPONSE_SCHEMA,
        )
        self._model = genai.GenerativeModel(
            "gemini-3-flash-preview",
            generation_config=generation_config,
        )

    async def process(self, image: bytes) -> OCRResult:
        img = PIL.Image.open(io.BytesIO(image))

        # 동기 API를 스레드 풀에서 실행해 이벤트 루프를 블로킹하지 않음
        response = await asyncio.to_thread(
            self._model.generate_content, [_PROMPT, img]
        )

        # Schema 모드: response.text가 바로 유효한 JSON → strip 처리만
        raw_text = (response.text or "").strip()
        try:
            data = json.loads(raw_text)
        except (json.JSONDecodeError, AttributeError):
            data = {}

        items = [OCRItem(**item) for item in data.get("items", [])]
        total = data.get("total_amount") or sum(i.price * i.quantity for i in items)
        confidence = _calc_confidence(data)

        warning = None
        if items and total != sum(i.price * i.quantity for i in items):
            warning = "품목 합계와 총액이 일치하지 않습니다."

        return OCRResult(
            merchant_name=data.get("merchant_name") or "",
            total_amount=total,
            date=data.get("date"),
            time=data.get("time"),
            category=data.get("category"),
            business_number=data.get("business_number"),
            items=items,
            ocr_engine="GEMINI_VISION",
            ocr_confidence=confidence,
            raw_text=raw_text,
            warning=warning,
            require_recheck=confidence < 0.7,
        )

