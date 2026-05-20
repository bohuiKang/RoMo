from pydantic import BaseModel
from typing import Literal, Optional

# 백엔드 Expense.Currency enum과 동일하게 유지
ExpenseCurrencyLiteral = Literal["KRW", "USD", "JPY", "EUR", "GBP", "CNY", "VND", "THB", "PHP", "ETC"]


class STTItem(BaseModel):
    name: str
    price: float   # 소수점 통화(USD 등) 지원을 위해 float
    quantity: int = 1


class STTResult(BaseModel):
    items: list[STTItem]
    total_amount: float   # 소수점 통화 합산 대비 float
    currency: ExpenseCurrencyLiteral = "KRW"  # 감지된 통화 (기본값 KRW)
    confidence: float
    raw_text: str
    parse_method: Literal["RULE_BASED"] = "RULE_BASED"
    error: Optional[str] = None


class STTJobQueued(BaseModel):
    job_id: str
    status: Literal["queued"] = "queued"
    estimated_seconds: int = 5


class STTJobStatusResponse(BaseModel):
    job_id: str
    status: Literal["queued", "processing", "done", "failed"]
    result: Optional[STTResult] = None
    error: Optional[str] = None
