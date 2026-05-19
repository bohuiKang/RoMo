import io
import json
import asyncio
import logging
import time

import PIL.Image
from google import genai
from google.genai import types

from app.engines.base import OCRAdapter
from app.schemas.ocr import OCRResult, OCRItem
from app.core.config import settings

logger = logging.getLogger(__name__)

# 지원 카테고리 목록 (프롬프트와 단일 출처로 관리)
_RECEIPT_CATEGORIES = ["숙박", "항공", "교통", "관광", "식비", "쇼핑"]

# JSON Schema 강제 모드: 모델이 이 스키마에 맞는 토큰만 샘플링
# → 마크다운 코드블록 wrap, 자연어 전환 불필요
_RESPONSE_SCHEMA = {
    "type": "object",
    "properties": {
        "country":         {"type": "string",  "nullable": True},
        "merchant_name":   {"type": "string",  "nullable": True},
        "merchant_name_translated":   {"type": "string",  "nullable": True},
        "category":        {"type": "string",  "nullable": True},
        "date":            {"type": "string",  "nullable": True},
        "time":            {"type": "string",  "nullable": True},
        "total_amount":    {"type": "number", "nullable": True},
        "total_discount":  {"type": "number", "nullable": True},
        "currency":        {"type": "string",  "nullable": True},
        "business_number": {"type": "string",  "nullable": True},
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name":     {"type": "string"},
                    "name_translated": {"type": "string", "nullable": True},
                    "price":    {"type": "number"},
                    "quantity": {"type": "integer"},
                    "discount": {"type": "number"},
                },
                "required": ["name", "price", "quantity"],
            },
        },
    },
    "required": ["country", "merchant_name", "date", "time", "total_amount", "business_number", "items"],
}

# _RESPONSE_SCHEMA의 required에서 파생 → 스키마 변경 시 자동 반영 (items 제외: 배열이라 항상 채워짐)
_CONFIDENCE_FIELDS = [f for f in _RESPONSE_SCHEMA["required"] if f != "items"]


def _calc_confidence(parsed: dict) -> float:
    """필수 필드 채움률로 OCR 신뢰도를 계산 (0.0 ~ 1.0)"""
    filled = sum(1 for f in _CONFIDENCE_FIELDS if parsed.get(f))
    return round(filled / len(_CONFIDENCE_FIELDS), 2)


_CATEGORIES_STR = ", ".join(f'"{c}"' for c in _RECEIPT_CATEGORIES)
_PROMPT = f"""영수증 이미지에서 아래 필드를 추출하세요. 영수증은 어떤 나라, 어떤 언어로 작성되어 있어도 됩니다.

입력되는 이미지는 **본래 하나의 매우 긴 영수증을 여러 장으로 나누어 찍은 사진들**일 수 있습니다.
여러 장의 사진이 입력되었더라도 서로 다른 영수증 여러 건이 아니라 같은 영수증의 이어지는 조각으로 보고, 한 건의 영수증 데이터로 추출하세요.
먼저 영수증이 발행된 나라를 파악한 뒤, 그 나라의 날짜 표기 관습, 세금/할인 처리 방식, 사업자 식별번호 형식을 고려하여 아래 필드를 채우세요.
country가 KR이거나 상호/품목명이 한국어인 경우 번역 필드는 반드시 null로 두세요. 한국어 영수증을 영어로 번역하지 마세요.
country가 KR인 경우 세금/서비스차지를 "Tax" 품목으로 추가하지 마세요.

- country: 영수증 발행 국가 (ISO 3166-1 alpha-2 코드, 예: KR, US, JP, FR. 불명확하면 null)
- merchant_name: 가맹점(상호)명을 영수증에 적힌 원문 언어 그대로 반환 (없으면 null)
- merchant_name_translated: merchant_name이 한국어가 아닌 경우 한국어로 번역. country가 KR이거나 merchant_name이 한국어면 반드시 null
- category: merchant_name과 items를 보고 판단하여 {_CATEGORIES_STR} 중 하나로 작성 (없으면 null)
- date: 날짜를 YYYY-MM-DD 형식으로 변환하여 반환. MM/DD/YYYY(미국), DD/MM/YYYY(유럽) 등 다양한 표기를 country를 참고하여 정규화할 것. 없으면 null
- time: 시간 (HH:MM 24시간제로 변환, 없으면 null)
- total_amount: 최종 실결제 금액. 소수점 그대로 실수(float)로 반환 (예: $12.99 → 12.99). 없으면 null
- 세금/서비스차지 처리: 해외 영수증처럼 품목 합계에 tax, VAT, GST, sales tax, service charge, tip, surcharge 등이 더해져 total_amount가 되는 경우, 해당 금액을 모두 합산해 items에 "Tax"라는 이름의 단일 품목으로 추가하세요. quantity는 1, price는 합산 금액, discount는 생략하세요.
- total_discount: 영수증 하단에 별도 항목으로 표시된 총액 차감 할인. 실수(float)로 반환. 개별 품목 discount 합산이 아님. 명시되지 않은 경우 반드시 null
- currency: 영수증에 사용된 통화 (ISO 4217 코드, 예: KRW, USD, JPY. 없으면 null)
- business_number: 사업자 식별 번호를 표기된 형식 그대로 반환 (한국 사업자등록번호, VAT Number, ABN 등. 없으면 null)
- items: 상품 목록. 각 항목은:
    name: 상품명을 원문 언어 그대로 반환 (특수기호, 불필요한 괄호 제거)
    name_translated: 해당 품목명이 한국어가 아닌 경우 한국어로 번역. country가 KR이거나 품목명이 한국어면 반드시 null
    price: 할인 전 해당 품목 총금액(단가×수량). 소수점 그대로 실수(float)로 반환 (예: 12.99)
    discount: 해당 품목의 총 할인 금액 (없으면 생략). 실수(float)로 반환.
    quantity: 총 수량
    중요: 동일 상품이 1+1, 증정 등으로 여러 줄에 걸쳐 있는 경우 하나로 합산 (price 합산, quantity 합산, discount 합산)"""


class GeminiVisionOCRAdapter(OCRAdapter):
    _MODEL_PRO = "gemini-3.1-flash-lite"
    _TIMEOUT_MS = 60_000  # HttpOptions.timeout is in milliseconds
    _SUPPORTED_MIME_TYPES = frozenset({"image/jpeg", "image/png", "image/webp"})

    def __init__(self):
        self.client = genai.Client(
            api_key=settings.GEMINI_API_KEY,
            http_options={"api_version": "v1alpha", "timeout": self._TIMEOUT_MS},
        )
        self._config = types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=_RESPONSE_SCHEMA,
        )

    async def process(self, images: list[bytes]) -> OCRResult:
        parts = [types.Part.from_text(text=_PROMPT)]
        for img_bytes in images:
            img = PIL.Image.open(io.BytesIO(img_bytes))
            mime_type = f"image/{img.format.lower()}" if img.format else "image/jpeg"
            if mime_type not in self._SUPPORTED_MIME_TYPES:
                logger.warning("Unsupported MIME type %s — converting to JPEG", mime_type)
                buf = io.BytesIO()
                img.convert("RGB").save(buf, format="JPEG", quality=90)
                img_bytes = buf.getvalue()
                mime_type = "image/jpeg"
            parts.append(types.Part(
                inline_data=types.Blob(mime_type=mime_type, data=img_bytes),
                media_resolution={"level": "media_resolution_high"},
            ))
        contents = [types.Content(parts=parts)]

        t0 = time.time()
        response = await asyncio.to_thread(
            self.client.models.generate_content,
            model=self._MODEL_PRO,
            contents=contents,
            config=self._config,
        )
        elapsed_sec = round(time.time() - t0, 2)

        # Schema 모드: response.text가 바로 유효한 JSON → strip 처리만
        raw_text = (response.text or "").strip()
        try:
            data = json.loads(raw_text)
        except (json.JSONDecodeError, AttributeError):
            data = {}

        # items.price = 해당 품목의 총금액(단가×수량, 할인 전)
        items = []

        for item in data.get("items", []):
            try:
                raw_discount = item.get("discount")
                i = OCRItem(
                    name=item.get("name", ""),
                    name_translated=item.get("name_translated", None),
                    price=round(float(item.get("price") or 0), 2),
                    quantity=int(item.get("quantity") or 1),
                    discount=round(float(raw_discount), 2) if raw_discount is not None else None,
                )
                items.append(i)
            except (TypeError, ValueError, AttributeError):
                logger.warning("OCR item 파싱 실패로 해당 항목을 건너뜁니다. raw_item=%s", item)

        country = str(data.get("country") or "").upper()
        if country == "KR":
            items = [item for item in items if item.name.strip().lower() != "tax"]

        parsed_total   = data.get("total_amount")
        total_discount = data.get("total_discount")
        currency       = data.get("currency")
        confidence     = _calc_confidence(data)

        # 할인 후 품목 합계 (fallback 및 warning 검증 공통 사용)
        net_items_total = sum(i.price - (i.discount or 0) for i in items)
        expected_total  = net_items_total - (total_discount or 0)

        # total_amount가 null이면 계산된 실결제 예상액으로 대체
        total = parsed_total if parsed_total is not None else expected_total

        if (
            items
            and parsed_total is not None
            and country != "KR"
            and expected_total < parsed_total
            and abs(parsed_total - expected_total) > 0.01
        ):
            tax_amount = round(parsed_total - expected_total, 2)
            items.append(
                OCRItem(
                    name="Tax",
                    name_translated="세금",
                    price=tax_amount,
                    quantity=1,
                    discount=None,
                )
            )
            net_items_total = sum(i.price - (i.discount or 0) for i in items)
            expected_total = net_items_total - (total_discount or 0)

        # warning: total_amount가 명시된 경우에만 불일치 검증
        warning = None
        if items and parsed_total is not None and abs(parsed_total - expected_total) > 0.01:
            warning = f"계산된 합계({expected_total})와 명시된 총액({parsed_total})이 일치하지 않습니다."

        return OCRResult(
            merchant_name=data.get("merchant_name") or "",
            total_amount=total,
            total_discount=total_discount,
            currency=currency,
            date=data.get("date"),
            time=data.get("time"),
            category=data.get("category"),
            country=data.get("country"),
            business_number=data.get("business_number"),
            items=items,
            ocr_engine="GEMINI_VISION",
            ocr_model=self._MODEL_PRO,
            elapsed_sec=elapsed_sec,
            ocr_confidence=confidence,
            raw_text=raw_text,
            warning=warning,
            require_recheck=confidence < 0.7,
            merchant_name_translated=data.get("merchant_name_translated"),
            
        )

