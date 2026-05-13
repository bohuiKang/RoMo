from abc import ABC, abstractmethod
from app.schemas.ocr import OCRResult


class OCRAdapter(ABC):
    @abstractmethod
    async def process(self, images: list[bytes]) -> OCRResult:
        pass
