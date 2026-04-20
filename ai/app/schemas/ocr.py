from pydantic import BaseModel
from typing import Literal, Optional
from datetime import date


class OCRItem(BaseModel):
    name: str
    price: int
    quantity: int


class OCRResult(BaseModel):
    merchant_name: str
    total_amount: int
    date: Optional[date] = None
    items: list[OCRItem] = []
    ocr_engine: Literal["CLOVA", "EASYOCR_LLM"]
    ocr_confidence: float
    raw_text: str
    warning: Optional[str] = None
    require_recheck: bool = False
