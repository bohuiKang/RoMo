import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.engines.normalizer import normalize_stt_text


class TestSttNormalizer(unittest.TestCase):
    def test_normalize_korean_amount_units(self):
        cases = [
            ("5만원", "50000원"),
            ("1천만원", "10000000원"),
            ("일만원", "10000원"),
            ("삼백만원", "3000000원"),
            ("천만원", "10000000원"),
            ("일억원", "100000000원"),
            ("3만 5천원", "35000원"),
            ("만오천 사백팔십오원", "15485원"),
            ("3만달러", "30000달러"),
        ]

        for raw, expected in cases:
            with self.subTest(raw=raw):
                self.assertEqual(normalize_stt_text(raw), expected)

    def test_normalize_stt_sentence_with_large_amounts(self):
        raw = "5만원 바나나 40만원 아이스 아메리카노 200만원 강보이 1천만원 김도현 1억"

        self.assertEqual(
            normalize_stt_text(raw),
            "50000원 바나나 400000원 아이스 아메리카노 2000000원 강보이 10000000원 김도현 100000000원",
        )


if __name__ == "__main__":
    unittest.main()
