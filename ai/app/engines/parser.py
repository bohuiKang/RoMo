"""
STT 텍스트 파싱 모듈
normalize_stt_text()로 정규화된 텍스트에서 지출 항목을 추출한다.

아키텍처:
    정규화 텍스트 → [이 모듈] → STTResult (JSON)
"""
import re
from app.schemas.stt import STTItem, STTResult
from app.engines.normalizer import normalize_stt_text

# ──────────────────────────────────────────
# 금액 패턴
# 파서는 순수 아라비아 숫자 + 원 패턴 하나만 담당한다.
# ──────────────────────────────────────────
_AMOUNT_PATTERN = re.compile(r"(\d[\d,]*)\s*원")

# 외화 패턴 (ISO 코드, 한국어 구어 단위어, 소수점 허용)
_CURRENCY_PATTERNS = [
    ("USD", re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*(?:달러|달라|불|USD|\$)", re.IGNORECASE)),
    ("JPY", re.compile(r"(\d[\d,]*)\s*(?:엔|円|JPY)",                     re.IGNORECASE)),
    ("EUR", re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*(?:유로|EUR|€)",           re.IGNORECASE)),
    ("GBP", re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*(?:파운드|GBP|£)",         re.IGNORECASE)),
    ("CNY", re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*(?:위안|콰이|CNY)",         re.IGNORECASE)),
    ("VND", re.compile(r"(\d[\d,]*)\s*(?:동|VND)",                         re.IGNORECASE)),
    ("THB", re.compile(r"(\d[\d,]*)\s*(?:바트|THB|฿)",                     re.IGNORECASE)),
    ("PHP", re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*(?:페소|PHP|₱)",           re.IGNORECASE)),
]

_QUANTITY_PATTERN = re.compile(r"(\d+)\s*(?:개|인분|잔|병|캔|봉|그릇)")

# 항목명 뒤에 붙는 한국어 조사/접미사
_TRAILING_PARTICLE = re.compile(r"(에서|으로|짜리|에|은|는|이|가|을|를|의|와|과|로|씩)$")
_COUNTER_WORDS = {"잔", "개", "병", "캔", "봉", "그릇", "인분"}

_SILENCE_THRESHOLD = 3  # 의미 있는 텍스트 최소 글자 수


def _detect_currency(sentences: list[str]) -> str:
    """전체 발화에서 외화 단위를 감지하여 ISO 코드 반환. 없으면 'KRW'."""
    counts: dict[str, int] = {}
    for sentence in sentences:
        for iso_code, pattern in _CURRENCY_PATTERNS:
            if pattern.search(sentence):
                counts[iso_code] = counts.get(iso_code, 0) + 1
    if counts:
        return max(counts, key=lambda k: counts[k])
    return "KRW"


def _extract_quantity(text: str) -> int:
    m = _QUANTITY_PATTERN.search(text)
    return int(m.group(1)) if m else 1


def _extract_name(text: str, amount_match_start: int) -> str:
    candidate = text[:amount_match_start].strip()
    tokens = candidate.split()
    name_tokens = []
    for t in tokens:
        if re.search(r"\d", t):           # 숫자 포함 토큰 제거
            continue
        if t in _COUNTER_WORDS:           # 단위 명사 단독 토큰 제거
            continue
        cleaned = _TRAILING_PARTICLE.sub("", t)  # 조사/접미사 제거
        if cleaned:
            name_tokens.append(cleaned)
    return " ".join(name_tokens).strip()


def _classify_failure(raw: str) -> str:
    stripped = raw.strip()
    if not stripped or len(stripped) < _SILENCE_THRESHOLD:
        return "silence"
    korean_chars = re.findall(r"[가-힣]", stripped)
    if len(korean_chars) < 2:
        return "noise"
    return "no_amount"


def parse_stt_text(raw: str) -> STTResult:
    """
    Whisper 원시 텍스트를 받아 정규화 후 지출 항목을 추출한다.

    Args:
        raw: Whisper가 출력한 원시 한국어 텍스트

    Returns:
        STTResult: 추출된 항목, 총액, 통화, 신뢰도, 원본 텍스트 포함
    """
    normalized = normalize_stt_text(raw)
    sentences = re.split(r"[,.。]", normalized)
    items: list[STTItem] = []

    detected_currency = _detect_currency(sentences)

    for sentence in sentences:
        sentence = sentence.strip()
        if not sentence:
            continue

        matched = False

        # 1순위: 외화 단위가 감지된 경우 외화 패턴 적용
        if detected_currency != "KRW":
            for iso_code, pattern in _CURRENCY_PATTERNS:
                if iso_code != detected_currency:
                    continue
                m = pattern.search(sentence)
                if m:
                    raw_val = float(m.group(1).replace(",", ""))
                    quantity = _extract_quantity(sentence)
                    unit_price = raw_val / quantity if quantity > 1 else raw_val
                    name = _extract_name(sentence, m.start())
                    if not name:
                        name = sentence
                    items.append(STTItem(name=name, price=unit_price, quantity=quantity))
                    matched = True
                    break

        # 2순위: 원화 패턴 (normalizer 이후 순수 아라비아 숫자만 남아 있음)
        if not matched:
            m = _AMOUNT_PATTERN.search(sentence)
            if m:
                line_total = float(int(m.group(1).replace(",", "")))
                quantity = _extract_quantity(sentence)
                unit_price = line_total / quantity if quantity > 1 else line_total
                name = _extract_name(sentence, m.start())
                if not name:
                    name = sentence
                items.append(STTItem(name=name, price=unit_price, quantity=quantity))

    total = sum(item.price * item.quantity for item in items)
    non_empty_sentences = [s for s in sentences if s.strip()]
    confidence = min(1.0, len(items) / max(len(non_empty_sentences), 1))
    error = None if items else _classify_failure(raw)

    return STTResult(
        items=items,
        total=total,
        currency=detected_currency,
        confidence=confidence,
        raw_text=raw,
        error=error,
    )
