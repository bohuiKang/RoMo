import re
import io
import asyncio
import av
import numpy as np
from faster_whisper import WhisperModel
from app.schemas.stt import STTItem, STTResult
from app.core.config import settings

_AMOUNT_PATTERNS = [
    (r"(\d+)만\s*(\d+)천\s*원?", lambda m: int(m.group(1)) * 10000 + int(m.group(2)) * 1000),
    (r"(\d+)만\s*원?",           lambda m: int(m.group(1)) * 10000),
    (r"(\d+)천\s*원?",           lambda m: int(m.group(1)) * 1000),
    (r"(\d[\d,]+)\s*원",         lambda m: int(m.group(1).replace(",", ""))),
]

_QUANTITY_PATTERN = re.compile(r"(\d+)\s*(?:개|인분|잔|병|캔|봉|그릇)")


def _extract_amount(text: str) -> int | None:
    for pattern, converter in _AMOUNT_PATTERNS:
        m = re.search(pattern, text)
        if m:
            return converter(m)
    return None


def _extract_quantity(text: str) -> int:
    m = _QUANTITY_PATTERN.search(text)
    return int(m.group(1)) if m else 1


def _extract_name(text: str, amount_match_start: int) -> str:
    candidate = text[:amount_match_start].strip()
    tokens = candidate.split()
    name_tokens = []
    for t in tokens:
        if re.search(r"\d", t):
            continue
        name_tokens.append(t)
    return " ".join(name_tokens).strip()


_NOISE_PATTERN = re.compile(r"[^\w\s가-힣]")
_SILENCE_THRESHOLD = 3  # 의미 있는 텍스트 최소 글자 수


def _classify_failure(raw: str) -> str:
    stripped = raw.strip()
    if not stripped or len(stripped) < _SILENCE_THRESHOLD:
        return "silence"
    korean_chars = re.findall(r"[가-힣]", stripped)
    if len(korean_chars) < 2:
        return "noise"
    return "no_amount"


def parse_stt_text(raw: str) -> STTResult:
    sentences = re.split(r"[,.。]", raw)
    items: list[STTItem] = []

    for sentence in sentences:
        sentence = sentence.strip()
        if not sentence:
            continue

        for pattern, converter in _AMOUNT_PATTERNS:
            m = re.search(pattern, sentence)
            if m:
                line_total = converter(m)
                quantity = _extract_quantity(sentence)
                unit_price = line_total // quantity if quantity > 1 else line_total
                name = _extract_name(sentence, m.start())
                if not name:
                    name = sentence
                items.append(STTItem(name=name, price=unit_price, quantity=quantity))
                break

    total = sum(item.price * item.quantity for item in items)
    confidence = min(1.0, len(items) / max(len(sentences), 1))
    error = None if items else _classify_failure(raw)

    return STTResult(
        items=items,
        total=total,
        confidence=confidence,
        raw_text=raw,
        error=error,
    )


def _decode_audio(audio_bytes: bytes) -> np.ndarray:
    container = av.open(io.BytesIO(audio_bytes))
    stream = container.streams.audio[0]
    resampler = av.AudioResampler(format="fltp", layout="mono", rate=16000)
    frames = []
    for frame in container.decode(stream):
        for rf in resampler.resample(frame):
            frames.append(rf.to_ndarray()[0])
    container.close()
    if not frames:
        return np.array([], dtype=np.float32)
    return np.concatenate(frames)


class WhisperSTTAdapter:
    def __init__(self):
        self._model = WhisperModel(
            settings.WHISPER_MODEL_NAME,
            device=settings.WHISPER_DEVICE,
            compute_type=settings.WHISPER_COMPUTE_TYPE,
        )

    def _transcribe_sync(self, audio: np.ndarray) -> str:
        segments, _ = self._model.transcribe(audio, language="ko")
        return "".join(s.text for s in segments).strip()

    async def transcribe(self, audio_bytes: bytes) -> STTResult:
        audio = await asyncio.to_thread(_decode_audio, audio_bytes)
        if audio.size == 0:
            return STTResult(items=[], total=0, confidence=0.0, raw_text="", error="silence")
        raw = await asyncio.to_thread(self._transcribe_sync, audio)
        return parse_stt_text(raw)
