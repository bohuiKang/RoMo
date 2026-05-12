import logging
from pydantic import BaseModel, Field, field_validator
from typing import Literal, Optional
from datetime import date as Date, datetime as DateTime

logger = logging.getLogger(__name__)


class OCRItem(BaseModel):
    name: str
    price: float          # 소수점 통화(USD 등) 지원을 위해 float
    quantity: int
    discount: Optional[float] = None  # 소수점 할인 금액 지원
    # 번역된 품목명
    name_translated: Optional[str] = None


class OCRResult(BaseModel):
    merchant_name: str
    # 번역된 상점명
    merchant_name_translated: Optional[str] = None
    total_amount: float        # 소수점 통화 합산 대비 float
    total_discount: Optional[float] = None  # 소수점 할인 금액 지원
    currency: Optional[str] = None
    date: Optional[Date] = None

    @field_validator("date", mode="before")
    @classmethod
    def sanitize_date(cls, v):
        if not v:
            return None
        if isinstance(v, DateTime):  # datetime is subclass of date — check first
            return v.date()
        if isinstance(v, Date):
            return v
        try:
            return Date.fromisoformat(str(v))
        except (ValueError, TypeError):
            logger.warning("sanitize_date: invalid date value=%r, set to None", v)
            return None
    time: Optional[str] = None
    category: Optional[str] = None
    country: Optional[str] = None
    business_number: Optional[str] = None
    items: list[OCRItem] = Field(default_factory=list)
    ocr_engine: Literal["GEMINI_VISION", "CUSTOM_VLM"]
    ocr_model: Optional[str] = None
    elapsed_sec: Optional[float] = None
    ocr_confidence: float
    raw_text: str
    warning: Optional[str] = None
    require_recheck: bool = False


class JobQueued(BaseModel):
    job_id: str
    status: Literal["queued"] = "queued"
    estimated_seconds: int = 3


class JobStatusResponse(BaseModel):
    job_id: str
    status: Literal["queued", "processing", "done", "failed"]
    result: Optional[OCRResult] = None
    error: Optional[str] = None
