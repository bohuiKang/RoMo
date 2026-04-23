from pydantic import BaseModel
from typing import Literal, Optional


class STTItem(BaseModel):
    name: str
    price: int
    quantity: int = 1


class STTResult(BaseModel):
    items: list[STTItem]
    total: int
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
