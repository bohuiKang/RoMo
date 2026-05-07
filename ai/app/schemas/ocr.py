from pydantic import BaseModel, Field
from typing import Literal, Optional
from datetime import date as Date


class OCRItem(BaseModel):
    name: str
    price: int
    quantity: int
    discount: Optional[int] = None
    # 번역된 품목명
    name_translated: Optional[str] = None


class OCRResult(BaseModel):
    merchant_name: str
    # 번역된 상점명
    merchant_name_translated: Optional[str] = None
    total_amount: int
    total_discount: Optional[int] = None
    currency: Optional[str] = None
    date: Optional[Date] = None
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
