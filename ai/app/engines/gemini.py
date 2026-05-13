import io
import json
import asyncio
import time

import PIL.Image
from google import genai
from google.genai import types

from app.engines.base import OCRAdapter
from app.schemas.ocr import OCRResult, OCRItem
from app.core.config import settings

# 지원 카테고리 목록 (프롬프트와 단일 출처로 관리)
_RECEIPT_CATEGORIES = ["숙박", "항공", "교통", "관광", "식비", "쇼핑"]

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
        "total_discount":  {"type": "integer", "nullable": True},
        "currency":        {"type": "string",  "nullable": True},
        "business_number": {"type": "string",  "nullable": True},
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name":     {"type": "string"},
                    "price":    {"type": "integer"},
                    "quantity": {"type": "integer"},
                    "discount": {"type": "integer"},
                },
                "required": ["name", "price", "quantity"],
            },
        },
    },
    "required": ["merchant_name", "date", "time", "total_amount", "business_number", "items"],
}

# _RESPONSE_SCHEMA의 required에서 파생 → 스키마 변경 시 자동 반영 (items 제외: 배열이라 항상 채워짐)
_CONFIDENCE_FIELDS = [f for f in _RESPONSE_SCHEMA["required"] if f != "items"]


def _calc_confidence(parsed: dict) -> float:
    """필수 필드 채움률로 OCR 신뢰도를 계산 (0.0 ~ 1.0)"""
    filled = sum(1 for f in _CONFIDENCE_FIELDS if parsed.get(f))
    return round(filled / len(_CONFIDENCE_FIELDS), 2)


_CATEGORIES_STR = ", ".join(f'"{c}"' for c in _RECEIPT_CATEGORIES)
_PROMPT = f"""영수증 이미지에서 아래 필드를 추출하세요.

- merchant_name: 가맹점(상호)명 (없으면 null)
- category: merchant_name과 items를 보고 판단하여 {_CATEGORIES_STR} 중 하나로 작성 (없으면 null)
- date: 날짜 (YYYY-MM-DD, 없으면 null)
- time: 시간 (HH:MM, 없으면 null)
- total_amount: 최종 실결제 금액 (정수, 없으면 null)
- total_discount: 영수증 하단에 별도 항목으로 표시된 총액 차감 할인 (카드사 할인, 포인트, 쿠폰 등 품목 소계 이후에 적용되는 할인). 개별 품목의 discount 합산이 아님. 해당 항목이 영수증에 명시되지 않은 경우 반드시 null
- currency: 영수증에 사용된 통화 코드 (예: KRW, USD, JPY 등 ISO 4217 형식, 없으면 null)
- business_number: 사업자등록번호 (XXX-XX-XXXXX, 없으면 null)
- items: 상품 목록. 각 항목은 name(영수증 특수기호나 불필요한 괄호, 접두/접미사를 모두 제거한 순수 상품명), price(할인 전 해당 품목의 총금액 = 단가×수량), discount(해당 품목의 총 할인 금액, 없으면 생략), quantity(총 수량). 중요: 동일한 상품명이 1+1, 증정 등으로 여러 줄로 적힙 경우 별도 목록으로 만들지 말고 하나로 합산할 것(price는 합산, quantity는 합산, discount는 합산). 예: 5900원짜다 1+1 품목 → price=11800, quantity=2, discount=5900"""


class GeminiVisionOCRAdapter(OCRAdapter):
    _MODEL_PRO = "gemini-3.1-flash-lite"

    _TIMEOUT_MS = 60_000  # HttpOptions.timeout is in milliseconds

    def __init__(self):
        # v1alpha 버전을 지정하여 신규 클라이언트 초기화
        self.client = genai.Client(
            api_key=settings.GEMINI_API_KEY,
            http_options={'api_version': 'v1alpha', 'timeout': self._TIMEOUT_MS}
        )
        self._config = types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=_RESPONSE_SCHEMA,
        )

    _SUPPORTED_MIME_TYPES = frozenset({"image/jpeg", "image/png", "image/gif", "image/webp", "image/heic", "image/heif"})

    async def process(self, image: bytes) -> OCRResult:
        img = PIL.Image.open(io.BytesIO(image))
        mime_type = f"image/{img.format.lower()}" if img.format else "image/jpeg"

        if mime_type not in self._SUPPORTED_MIME_TYPES:
            buf = io.BytesIO()
            img.convert("RGB").save(buf, format="JPEG", quality=90)
            image = buf.getvalue()
            mime_type = "image/jpeg"

        t0 = time.time()
        
        # media_resolution 옵션을 포함한 Content 구성
        contents = [
            types.Content(
                parts=[
                    types.Part.from_text(text=_PROMPT),
                    types.Part(
                        inline_data=types.Blob(
                            mime_type=mime_type,
                            data=image,
                        ),
                        media_resolution={"level": "media_resolution_high"}
                    )
                ]
            )
        ]

        response = await asyncio.to_thread(
            self.client.models.generate_content,
            model=self._MODEL_PRO,
            contents=contents,
            config=self._config
        )
        elapsed_sec = round(time.time() - t0, 2)

        # Schema 모드: response.text가 바로 유효한 JSON → strip 처리만
        raw_text = (response.text or "").strip()
        try:
            data = json.loads(raw_text)
        except (json.JSONDecodeError, AttributeError):
            data = {}

        # items.price = 해당 품목의 총금액(단가×수량, 할인 전)
        items = [OCRItem(**item) for item in data.get("items", [])]

        parsed_total   = data.get("total_amount")
        total_discount = data.get("total_discount")
        currency       = data.get("currency")
        confidence     = _calc_confidence(data)

        # 할인 후 품목 합계 (fallback 및 warning 검증 공통 사용)
        net_items_total = sum(i.price - (i.discount or 0) for i in items)
        expected_total  = net_items_total - (total_discount or 0)

        # total_amount가 null이면 계산된 실결제 예상액으로 대체
        total = parsed_total if parsed_total is not None else expected_total

        # warning: total_amount가 명시된 경우에만 불일치 검증
        warning = None
        if items and parsed_total is not None and parsed_total != expected_total:
            warning = f"계산된 합계({expected_total})와 명시된 총액({parsed_total})이 일치하지 않습니다."

        return OCRResult(
            merchant_name=data.get("merchant_name") or "",
            total_amount=total,
            total_discount=total_discount,
            currency=currency,
            date=data.get("date"),
            time=data.get("time"),
            category=data.get("category"),
            business_number=data.get("business_number"),
            items=items,
            ocr_engine="GEMINI_VISION",
            ocr_model=self._MODEL_PRO,
            elapsed_sec=elapsed_sec,
            ocr_confidence=confidence,
            raw_text=raw_text,
            warning=warning,
            require_recheck=confidence < 0.7,
        )

