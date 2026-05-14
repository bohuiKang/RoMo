import logging
from pydantic import BaseModel, Field, field_validator
from typing import Literal, Optional
from datetime import date as Date, datetime as DateTime

logger = logging.getLogger(__name__)


class OCRItem(BaseModel):
    name: str
    price: int
    quantity: int
    discount: Optional[int] = None


class OCRResult(BaseModel):
    merchant_name: str
    total_amount: int
    total_discount: Optional[int] = None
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
