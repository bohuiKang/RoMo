"""
Whisper STT 출력 정규화 모듈
한자어/고유어 수사를 아라비아 숫자로 변환하여 파서가  처리할 수 있는 형태로 만든다.

아키텍처:
    음성 → Whisper → [이 모듈] → parser.py → STTResult
"""
import re

# ──────────────────────────────────────────
# 한자어(Sino-Korean) 수사 변환
# ──────────────────────────────────────────
_SINO_DIGIT = {'일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '칠': 7, '팔': 8, '구': 9}
_SINO_UNIT  = {'십': 10, '백': 100, '천': 1000}       


def _parse_sub_4digit(text: str) -> int:
    """최대 4자리 한자어 수사 파싱. 예: '이천오백' → 2500"""
    result, current = 0, 0
    for ch in text:
        if ch in _SINO_DIGIT:
            current = _SINO_DIGIT[ch]
        elif ch in _SINO_UNIT:
            result += (current if current else 1) * _SINO_UNIT[ch]
            current = 0
    return result + current


def _sino_to_int(text: str) -> int:
    """
    한자어 수사 문자열을 정수로 변환.
    예: '삼만이천오백' → 32500, '만오천사백팔십오' → 15485
    """
    parts = text.split('만')
    if len(parts) == 1:
        return _parse_sub_4digit(parts[0])
    before = _parse_sub_4digit(parts[0]) if parts[0] else 1
    after  = _parse_sub_4digit(parts[1]) if parts[1] else 0
    return before * 10000 + after


# ──────────────────────────────────────────
# 금액 정규화
# ──────────────────────────────────────────

# 외화 단위를 포함한 정규식 패턴
_CURRENCY_SUFFIX = r'(?:원|달러|달라|불|엔|유로|파운드|위안|콰이|동|바트|페소)'

# ──────────────────────────────────────────
# 아라비아+한자어 혼합 금액 정규화
# ──────────────────────────────────────────
# Whisper가 "3만원", "3만 5천원"처럼 아라비아 숫자와  한자어 단위를 섞어 출력할 때 처리.
# 외화도 동일하게 처리: "3만달러" → "30000달러"       
_MIXED_만천_RE = re.compile(rf'(\d+)\s*만\s*(\d+)\s*천\s*({_CURRENCY_SUFFIX})', re.IGNORECASE)
_MIXED_만_RE   = re.compile(rf'(\d+)\s*만\s*({_CURRENCY_SUFFIX})', re.IGNORECASE)
_MIXED_천_RE   = re.compile(rf'(\d+)\s*천\s*({_CURRENCY_SUFFIX})', re.IGNORECASE)

_KOREAN_LARGE_AMOUNT_RE = re.compile(
    rf'(?<![가-힣])'
    rf'([0-9,일이삼사오육칠팔구십백천만억\s]*[만억])' 
    rf'\s*({_CURRENCY_SUFFIX})?',
    re.IGNORECASE,
)

def _normalize_mixed_amounts(text: str) -> str:       
    """아라비아+한자어 단위 혼합 금액을 순수 아라비아 숫자로 변환.

    예: '3만 5천원' → '35000원', '3만원' → '30000원', '3천원' → '3000원'
    외화: '3만달러' → '30000달러'
    만+천 패턴을 먼저 처리해야 '3만 5천원'이 '3만'으로 오분리되지 않는다.
    """
    text = _MIXED_만천_RE.sub(
        lambda m: str(int(m.group(1)) * 10000 + int(m.group(2)) * 1000) + m.group(3), text
    )
    text = _MIXED_만_RE.sub(
        lambda m: str(int(m.group(1)) * 10000) + m.group(2), text
    )
    text = _MIXED_천_RE.sub(
        lambda m: str(int(m.group(1)) * 1000) + m.group(2), text
    )
    return text

def _parse_korean_amount_expr(expr: str) -> int | None:
    expr = re.sub(r"[\s,]", "", expr)
    if not expr:
        return None

    digit_map = {
        "일": 1, "이": 2, "삼": 3, "사": 4, "오": 5,  
        "육": 6, "칠": 7, "팔": 8, "구": 9,
    }
    small_units = {"십": 10, "백": 100, "천": 1000}   
    large_units = {"만": 10_000, "억": 100_000_000}   

    total = 0
    section = 0
    number = None
    i = 0

    while i < len(expr):
        ch = expr[i]

        if ch.isdigit():
            j = i
            while j < len(expr) and expr[j].isdigit():
                j += 1
            number = int(expr[i:j])
            i = j
            continue

        if ch in digit_map:
            number = digit_map[ch]

        elif ch in small_units:
            section += (number if number is not None else 1) * small_units[ch]
            number = None

        elif ch in large_units:
            section += number if number is not None else 0
            if section == 0:
                section = 1
            total += section * large_units[ch]        
            section = 0
            number = None

        else:
            return None

        i += 1

    section += number if number is not None else 0    
    return total + section


def _normalize_large_numeric_units(text: str) -> str: 
    """만/억이 포함된 한국어 금액 표현을 원 단위 숫자 로 변환."""

    def _replace(m: re.Match) -> str:
        expr = m.group(1)
        currency = m.group(2)

        # '3만 5천원', '만오천원'처럼 뒤에 하위 단위가 이어지는 표현은 기존 로직에 맡긴다.
        tail = m.string[m.end():]
        if currency is None and re.match(r"\s*[0-9,일 이삼사오육칠팔구십백천]", tail):
            return m.group(0)

        amount = _parse_korean_amount_expr(expr)      
        if amount is None:
            return m.group(0)

        return f"{amount}{currency or '원'}"

    return _KOREAN_LARGE_AMOUNT_RE.sub(_replace, text)

# 스텝 1: "만오천 사백팔십오원" 처럼 공백으로 쪼개진  숫자를 먼저 붙임
_MERGE_SPLIT_RE = re.compile(
    rf'([일이삼사오육칠팔구십백천만]+)\s+([일이삼사오 육칠팔구십백천만]+\s*{_CURRENCY_SUFFIX})'
)

def _merge_split_amounts(text: str) -> str:
    """공백으로 나뉜 한자어 금액 토큰 병합. 예: '만오 천 사백팔십오원' → '만오천사백팔십오원'"""
    prev = None
    while prev != text:          # 중첩 공백이 있을 수 있어 안정화될 때까지 반복
        prev = text
        text = _MERGE_SPLIT_RE.sub(r'\1\2', text)     
    return text


# 스텝 2: 한자어+통화 패턴을 아라비아 숫자로 치환     
_SINO_AMOUNT_RE = re.compile(rf'[일이삼사오육칠팔구십 백천만]+\s*{_CURRENCY_SUFFIX}')

def _normalize_amounts(text: str) -> str:
    """'삼만이천원' → '32000원', '백십오 달러' → '115 달러'"""
    def _replace(m: re.Match) -> str:
        # 통화 단위(글자)와 숫자 부분을 분리
        full_match = m.group(0)
        # 문자열 뒤에서부터 통화 단위를 찾음
        currency_match = re.search(_CURRENCY_SUFFIX + r'$', full_match)
        if not currency_match:
            return full_match

        currency = currency_match.group(0)
        korean_num = full_match[:currency_match.start()].strip()

        try:
            return str(_sino_to_int(korean_num)) + (' ' if ' ' in full_match else '') + currency
        except Exception:
            return full_match          # 변환 실패 시 원본 유지
    return _SINO_AMOUNT_RE.sub(_replace, text)        


# ──────────────────────────────────────────
# 수량 정규화
# ──────────────────────────────────────────
_NATIVE_QTY = {                        # 고유어 수사 (개, 잔 등에 쓰임)
    '하나': 1, '한': 1,
    '둘': 2,  '두': 2,
    '셋': 3,  '세': 3,
    '넷': 4,  '네': 4,
    '다섯': 5, '여섯': 6,
    '일곱': 7, '여덟': 8,
    '아홉': 9, '열': 10,
}
_COUNTER_UNITS = r'(?:개|인분|잔|병|캔|봉|그릇)'      
_NATIVE_ALT    = '|'.join(sorted(_NATIVE_QTY, key=len, reverse=True))

_NATIVE_QTY_RE = re.compile(rf'({_NATIVE_ALT})\s*{_COUNTER_UNITS}')
_SINO_QTY_RE   = re.compile(rf'([일이삼사오육칠팔구])\s*{_COUNTER_UNITS}')   # 단독 한자어 수사


def _normalize_quantities(text: str) -> str:
    """'두잔' → '2잔', '이인분' → '2인분'"""
    def _replace_native(m: re.Match) -> str:
        num  = m.group(1)
        unit = m.group(0)[len(num):]
        return str(_NATIVE_QTY.get(num, num)) + unit  

    def _replace_sino(m: re.Match) -> str:
        num  = m.group(1)
        unit = m.group(0)[len(num):]
        return str(_SINO_DIGIT.get(num, num)) + unit  

    text = _NATIVE_QTY_RE.sub(_replace_native, text)  
    text = _SINO_QTY_RE.sub(_replace_sino, text)      
    return text


# ──────────────────────────────────────────
# 문장 경계 삽입
# ──────────────────────────────────────────
# 숫자+통화 뒤에 다음 항목이 이어지면 쉼표 삽입 (단,  바로 뒤에 불용어 패턴이 오지 않을 때만)
_POST_PRICE_RE = re.compile(rf'(\d+\s?{_CURRENCY_SUFFIX})\s+(?!짜리|샀고|사고|이고|인데)')

def _insert_sentence_boundaries(text: str) -> str:    
    """'아메리카노 5000원 라떼 12000원' → '아메리카노 5000원, 라떼 12000원'"""
    return _POST_PRICE_RE.sub(r'\1, ', text)


# ──────────────────────────────────────────
# 공개 API
# ──────────────────────────────────────────

def _cleanup_whisper_noise(text: str) -> str:
    """
    Whisper 고유의 오염 토큰 및 불필요한 서술어를 일반화된 형태로 정리.
    메뉴명 손상을 막기 위해 보수적으로 형태 기반(샀-, 했- 등)으로만 접근.
    """
    # 1. 문장 맨 앞 filler 제거
    text = re.sub(r"^(?:어|음|이제)\s+", "", text.strip())

    # 2. 일반화된 형태의 서술어/접속사/잡음 제거      
    # \b(단어 경계)를 사용하여 독립된 단어일 때만 제거 (예: '샀고', '짜 리', '그 다음')
    noise_patterns = [
        r"\b샀\w*\b",          # 샀고, 샀어, 샀는데 등
        r"\b했\w*\b",          # 했고, 했어 등        
        r"\b그리고\b",
        r"\b그\s*다음\w*\b",    # 그 다음, 그 다음에  
        r"\b다음에\b",
        r"\b이제\b",
        r"\b짜\s*리\w*\b",      # 짜리, 짜리를, 짜 리 (띄어쓰기 오염 대응)
        r"\b하고\b",
        r"\b개나\b"
    ]

    for p in noise_patterns:
        text = re.sub(p, " ", text)

    return re.sub(r"\s+", " ", text).strip()

def normalize_stt_text(raw: str) -> str:
    """
    Whisper 출력 텍스트를 파서가 처리 가능한 형태로 정규화.

    처리 순서:
        0. Whisper 오염 텍스트 및 서술어 Cleanup      
        1. 공백으로 쪼개진 금액 토큰 병합
        2. 한자어 금액 수사 → 아라비아 숫자 (삼만원 → 30000원)
        3. 아라비아+한자어 혼합 금액 → 아라비아 숫자 (3만원 → 30000원)
        4. 한자어/고유어 수량 수사 → 아라비아 숫자 (두잔 → 2잔)
    """
    text = _cleanup_whisper_noise(raw)
    text = _normalize_mixed_amounts(text)
    text = _normalize_large_numeric_units(text)       
    text = _merge_split_amounts(text)
    text = _normalize_amounts(text)
    text = _normalize_quantities(text)
    # text = _insert_sentence_boundaries(text)  # Whisper 띄어쓰기 깨짐 파괴 방지를 위해 비활성화
    return text