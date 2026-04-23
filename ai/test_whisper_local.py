"""
faster-whisper local test script
Usage:
  python test_whisper_local.py                  # model load only
  python test_whisper_local.py <audio_file>     # transcribe audio (wav/webm/mp3/m4a)
"""

import sys
import io
import time
import av
import numpy as np


def test_model_load():
    print("[1] Loading WhisperModel (large-v3-turbo, cpu, int8)...")
    t0 = time.time()
    from faster_whisper import WhisperModel
    model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
    elapsed = time.time() - t0
    print(f"    OK model loaded ({elapsed:.1f}s)")
    return model


def decode_audio(audio_path: str) -> np.ndarray:
    """PyAV로 오디오 디코딩 -> 16kHz mono float32 numpy array"""
    print(f"[2] Audio decode: {audio_path}")
    container = av.open(audio_path)
    stream = container.streams.audio[0]
    orig_info = f"{stream.sample_rate}Hz, {stream.channels}ch"

    resampler = av.AudioResampler(format="fltp", layout="mono", rate=16000)
    frames = []
    for frame in container.decode(stream):
        for rf in resampler.resample(frame):
            frames.append(rf.to_ndarray()[0])
    container.close()

    audio = np.concatenate(frames)
    duration = len(audio) / 16000
    print(f"    original : {orig_info}, {duration:.1f}s")
    print(f"    converted: 16000Hz, mono, {len(audio)} samples")
    print("    OK conversion done")
    return audio


def test_transcribe(model, audio: np.ndarray):
    print("[3] Transcribing (language=ko)...")
    t0 = time.time()
    segments, info = model.transcribe(audio, language="ko")
    segments = list(segments)
    elapsed = time.time() - t0

    raw_text = "".join(s.text for s in segments).strip()
    print(f"    language : {info.language} (prob {info.language_probability:.2%})")
    print(f"    elapsed  : {elapsed:.1f}s")
    print(f"    result   : {raw_text!r}")
    print("    OK transcription done")
    return raw_text


if __name__ == "__main__":
    audio_path = sys.argv[1] if len(sys.argv) > 1 else None

    model = test_model_load()

    if audio_path:
        audio = decode_audio(audio_path)
        test_transcribe(model, audio)
    else:
        print("[2] No audio file specified -- model load check only")
        print("    Usage: python test_whisper_local.py <audio_file>")
