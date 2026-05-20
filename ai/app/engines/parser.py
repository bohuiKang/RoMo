import re
import logging
from collections import Counter
from app.schemas.stt import STTItem, STTResult
from app.engines.normalizer import normalize_stt_text

# ──────────────────────────────────────────
# 금액 패턴
# ──────────────────────────────────────────
_AMOUNT_PATTERN = re.compile(r"(\d[\d,]*)\s*원")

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
_TRAILING_PARTICLE = re.compile(r"(에서|으로|에|은|는|이|가|을|를|의|와|과|로|씩)$")
_COUNTER_WORDS = {"잔", "개", "병", "캔", "봉", "그릇", "인분"}
_QTY_TOKEN_PATTERN = re.compile(r"^\d+(?:" + "|".join(_COUNTER_WORDS) + r")?$")

_SILENCE_THRESHOLD = 3  # 의미 있는 텍스트 최소 글자 수

logger = logging.getLogger(__name__)


def _extract_quantity(chunk: str) -> int:
    m = _QUANTITY_PATTERN.search(chunk)
    return int(m.group(1)) if m else 1


def _extract_name(chunk: str) -> str:
    tokens = chunk.split()
    name_tokens = []
    for t in tokens:
        cleaned = _TRAILING_PARTICLE.sub("", t)  # 조사/접미사 우선 제거
        
        # 상품명 보호 규칙 (예: "3호", "2호" 등이 Whisper 띄어쓰기 오류로 "3호 를"처럼 분리되었을 때 보호)
        if re.match(r"^\d+호$", cleaned):
            name_tokens.append(cleaned)
            continue
            
        if _QTY_TOKEN_PATTERN.match(t):   # 수량 토큰 제거
            continue
        if t in _COUNTER_WORDS:           # 단위 명사 단독 토큰 제거
            continue
            
        if cleaned:
            name_tokens.append(cleaned)
    
    # 만약 이름으로 추출된 것이 없다면 원래 청크 반환 (비상 폴백)
    if not name_tokens:
        return chunk.strip()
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
    정규화된 텍스트에서 가격을 Anchor로 탐색하여 각 품목을 추출한다.
    """
    logger.info("STT Pipeline [1] 원문: %s", raw)
    normalized = normalize_stt_text(raw)
    logger.info("STT Pipeline [2] 정규화 후: %s", normalized)
    
    # 1. 전체 텍스트에서 모든 가격 Anchor 탐색
    anchors = []
    for m in _AMOUNT_PATTERN.finditer(normalized):
        anchors.append((m, "KRW"))
    for iso, pattern in _CURRENCY_PATTERNS:
        for m in pattern.finditer(normalized):
            anchors.append((m, iso))
            
    # 매칭 시작 위치순으로 정렬
    anchors.sort(key=lambda x: x[0].start())
    
    # 겹치는 Anchor 제거 (예: 동일 금액을 여러 번 잡은 경우 방지)
    valid_anchors = []
    last_end = -1
    for m, iso in anchors:
        if m.start() >= last_end:
            valid_anchors.append((m, iso))
            last_end = m.end()

    items: list[STTItem] = []
    iso_counter = Counter()
    
    chunk_start = 0
    # 2. 각 Anchor별로 앞쪽 텍스트를 Chunk로 분리하여 파싱
    for match, iso in valid_anchors:
        # 현재 가격 바로 앞까지의 텍스트가 현재 품목의 Chunk
        chunk = normalized[chunk_start:match.start()].strip()
        
        # 쉼표(,)나 마침표(.) 등 기존 문장 경계가 Chunk 앞에 남아있을 수 있으므로 제거
        chunk = re.sub(r"^[,.。\s]+", "", chunk)
        chunk = re.sub(r"[,.。\s]+$", "", chunk).strip()
        
        # 단가 추출
        raw_val_str = match.group(1).replace(",", "")
        raw_val = float(raw_val_str)
        
        # 수량 및 품목명 추출
        quantity = _extract_quantity(chunk)
        unit_price = raw_val / quantity if quantity > 1 else raw_val
        name = _extract_name(chunk)
        
        if not name:
            name = "알 수 없는 항목"
            
        items.append(STTItem(name=name, price=unit_price, quantity=quantity))
        iso_counter[iso] += 1
        
        chunk_start = match.end()

    # 전체의 대표 통화 결정 (가장 많이 감지된 통화, 기본은 KRW)
    detected_currency = iso_counter.most_common(1)[0][0] if iso_counter else "KRW"
    
    # 합계는 환율 상관없이 단순히 숫자를 합산함 (STT 결과 스키마 한계상)
    total_amount = sum(item.price * item.quantity for item in items)
    
    # 신뢰도는 발견된 Anchor 대비 실제 추출된 아이템 비율로 대략적 계산
    # anchor 기반에서는 items 길이가 valid_anchors 길이와 같으므로 1.0에 가까움
    # 의미 있는 문장 길이가 짧은데 item이 적으면 패널티 부여
    word_count = len(normalized.split())
    confidence = min(1.0, (len(items) * 3) / max(word_count, 1)) if items else 0.0
    
    # Anchor가 하나도 없는데 텍스트가 의미있게 존재한다면 오류 처리
    error = None if items else _classify_failure(raw)

    logger.info("STT Pipeline [3] 파싱 결과: 품목수=%d, 총액=%s, 에러=%s", len(items), total_amount, error)

    return STTResult(
        items=items,
        total_amount=total_amount,
        currency=detected_currency,
        confidence=round(confidence, 2),
        raw_text=raw,
        error=error,
    )
