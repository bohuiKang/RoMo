"""
Gemini http_options.timeout 동작 검증 스크립트

실행:
    cd S14P31F204/ai
    source venv/Scripts/activate
    python scripts/test_timeout.py <이미지파일>

확인 사항:
    1. timeout=1s 설정 시 TimeoutError가 발생하는지
    2. asyncio.to_thread를 통해 예외가 제대로 전파되는지
    3. 발생하는 예외 타입이 무엇인지 (ocr_consumer의 except Exception이 잡는지)
"""

import asyncio
import io
import sys
import time
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


async def test_timeout(image_path: str) -> None:
    from google import genai
    from google.genai import types
    from app.core.config import settings

    print(f"이미지: {image_path}")
    image_bytes = Path(image_path).read_bytes()

    # ── 1. timeout=1s (의도적으로 짧게) ───────────────────────
    print("\n[TEST 1] timeout=1s → TimeoutError 발생 예상")
    client_short = genai.Client(
        api_key=settings.GEMINI_API_KEY,
        http_options={"api_version": "v1alpha", "timeout": 1},
    )

    contents = [
        types.Content(
            parts=[
                types.Part.from_text(text="이 영수증에서 총금액만 알려주세요."),
                types.Part(
                    inline_data=types.Blob(mime_type="image/jpeg", data=image_bytes)
                ),
            ]
        )
    ]

    t0 = time.time()
    try:
        response = await asyncio.to_thread(
            client_short.models.generate_content,
            model="gemini-3.1-flash-lite",
            contents=contents,
        )
        print(f"  결과(예상 밖): {response.text[:80]}")
    except Exception as e:
        elapsed = round(time.time() - t0, 2)
        print(f"  예외 발생 ({elapsed}s): {type(e).__name__}: {str(e)[:120]}")
        print(f"  MRO: {[c.__name__ for c in type(e).__mro__]}")
        print(f"  except Exception으로 잡힘: {isinstance(e, Exception)}")

    # ── 2. timeout=60s (운영 설정) ─────────────────────────────
    print("\n[TEST 2] timeout=60s → 정상 응답 예상")
    client_normal = genai.Client(
        api_key=settings.GEMINI_API_KEY,
        http_options={"api_version": "v1alpha", "timeout": 60},
    )

    t0 = time.time()
    try:
        response = await asyncio.to_thread(
            client_normal.models.generate_content,
            model="gemini-3.1-flash-lite",
            contents=contents,
        )
        elapsed = round(time.time() - t0, 2)
        print(f"  정상 응답 ({elapsed}s): {(response.text or '')[:120]}")
    except Exception as e:
        elapsed = round(time.time() - t0, 2)
        print(f"  예외 ({elapsed}s): {type(e).__name__}: {str(e)[:120]}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("사용법: python scripts/test_timeout.py <이미지파일>")
        print("예시:   python scripts/test_timeout.py sample.jpg")
        sys.exit(1)

    asyncio.run(test_timeout(sys.argv[1]))
