import io
import asyncio
import av
import numpy as np
import logging
from faster_whisper import WhisperModel
from app.schemas.stt import STTResult
from app.core.config import settings
from app.engines.parser import parse_stt_text  # 파싱 은 parser.py에 위임

logger = logging.getLogger(__name__)


def _decode_audio(audio_bytes: bytes) -> np.ndarray:  
    """오디오 바이트를 16kHz mono float32 numpy array 로 디코딩."""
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
        """faster-whisper 모델로 동기 추론. 한국어 고 정."""
        segments, _ = self._model.transcribe(
            audio,
            language="ko",
            beam_size=1,
            temperature=0,
            condition_on_previous_text=False,
            vad_filter=True,
            no_speech_threshold=0.6,
            compression_ratio_threshold=2.4,
        )
        text = " ".join(s.text.strip() for s in segments).strip()
        logger.info(f"raw whisper: {text}")
        return text

    async def transcribe(self, audio_bytes: bytes) -> STTResult:
        """
        오디오 바이트를 받아 STTResult를 반환하는 비동기 메서드.

        파이프라인:
            bytes → _decode_audio → _transcribe_sync → parse_stt_text → STTResult
        """
        audio = await asyncio.to_thread(_decode_audio, audio_bytes)
        if audio.size == 0:
            return STTResult(items=[], total_amount=0, confidence=0.0, raw_text="", error="silence")
        raw = await asyncio.to_thread(self._transcribe_sync, audio)
        return parse_stt_text(raw)