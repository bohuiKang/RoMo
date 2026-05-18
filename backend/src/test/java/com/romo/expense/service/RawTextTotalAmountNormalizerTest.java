package com.romo.expense.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RawTextTotalAmountNormalizerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    @DisplayName("테스트 ❶: total_amount 누락 + items 존재 ➜ total_amount 키로 정상 합산액 주입 확인")
    void test1_MissingTotalAmount_ShouldCalculateSumFromItems() throws Exception {
        // given
        String rawText = "{"
                + "  \"items\": ["
                + "    {\"name\": \"Americano\", \"price\": 4500.5},"
                + "    {\"name\": \"Cookie\", \"price\": 3000}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "job-1");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asDouble()).isEqualTo(7500.5);
    }

    @Test
    @DisplayName("테스트 ❷: snake_case/camelCase 중 유효한 값이 존재할 때(수치 0 포함) ➜ 덮어쓰기 없이 기존 값 엄격 보존 확인")
    void test2_ExistingValidTotalAmount_ShouldNotOverwrite() throws Exception {
        // 1. total_amount가 0일 때
        String rawText1 = "{\"total_amount\": 0, \"items\": [{\"name\": \"A\", \"price\": 1000}]}";
        String normalized1 = RawTextTotalAmountNormalizer.normalize(rawText1, "job-2");
        JsonNode root1 = objectMapper.readTree(normalized1);
        assertThat(root1.get("total_amount").asInt()).isEqualTo(0);

        // 2. totalAmount가 5000일 때 (camelCase)
        String rawText2 = "{\"totalAmount\": 5000, \"items\": [{\"name\": \"A\", \"price\": 1000}]}";
        String normalized2 = RawTextTotalAmountNormalizer.normalize(rawText2, "job-3");
        JsonNode root2 = objectMapper.readTree(normalized2);
        assertThat(root2.get("totalAmount").asInt()).isEqualTo(5000);
        assertThat(root2.has("total_amount")).isFalse(); // 보정이 작동하지 않으므로 total_amount 미생성
    }

    @Test
    @DisplayName("테스트 ❸: total_amount: '' (빈 문자열) & totalAmount: null 혼재 상황 ➜ 우선순위 가드 작동 및 total_amount 보정")
    void test3_EmptyStringAndNullTotalAmount_ShouldBeNormalized() throws Exception {
        // given
        String rawText = "{"
                + "  \"total_amount\": \"   \","
                + "  \"totalAmount\": null,"
                + "  \"items\": ["
                + "    {\"name\": \"A\", \"price\": 2000},"
                + "    {\"name\": \"B\", \"price\": \"3,000\"}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "job-4");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        // total_amount가 5000 정수로 판단되어 Long 매핑되는지도 함께 확인
        assertThat(root.get("total_amount").isIntegralNumber()).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(5000L);
    }

    @Test
    @DisplayName("테스트 ❹: items 내 일부 항목만 유효한 가격일 때 (누락, 'NaN', 음수, 콤마 포함 '12,000') ➜ 유효 항목들만 부분 합산")
    void test4_PartialSumCalculationWithVariousPriceFormats() throws Exception {
        // given
        String rawText = "{"
                + "  \"items\": ["
                + "    {\"name\": \"Valid 1\", \"price\": 5000},"
                + "    {\"name\": \"Comma Price\", \"price\": \" 12,000 \"},"
                + "    {\"name\": \"NaN Price\", \"price\": \"NaN\"},"
                + "    {\"name\": \"Negative Price\", \"price\": -2000},"
                + "    {\"name\": \"Missing Price\"}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "job-5");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        // Valid 1(5000) + Comma Price(12000) + NaN(0) + Negative(-2000 ➜ 0원 치환) + Missing(0) = 17000
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(17000L);
    }

    @Test
    @DisplayName("테스트 ❺: rawText 파싱 실패(비JSON) 또는 items가 비배열/빈배열인 경우 ➜ Fail-safe 가드 작동 (원문 보존)")
    void test5_FailSafe_ShouldKeepOriginalText() {
        // 1. 비JSON 문자열
        String invalidJson = "This is not a JSON string";
        String normalized1 = RawTextTotalAmountNormalizer.normalize(invalidJson, "job-6");
        assertThat(normalized1).isEqualTo(invalidJson);

        // 2. items가 비배열
        String nonArrayItems = "{\"items\": \"not-an-array\"}";
        String normalized2 = RawTextTotalAmountNormalizer.normalize(nonArrayItems, "job-7");
        assertThat(normalized2).isEqualTo(nonArrayItems);

        // 3. items가 빈 배열
        String emptyItems = "{\"items\": []}";
        String normalized3 = RawTextTotalAmountNormalizer.normalize(emptyItems, "job-8");
        assertThat(normalized3).isEqualTo(emptyItems);
    }

    @Test
    @DisplayName("추가 테스트: 부동소수점 오차가 발생하더라도 정수로 깔끔하게 수렴되는지 검증")
    void test_FloatingPointPrecisionGuard() throws Exception {
        // given: 0.1을 10번 더하거나 부동소수점 연산으로 오차가 극미하게 남을 때 (7.00000000000001 등)
        // 4500.1 + 2999.9 = 7500.0 (부동소수점 덧셈 오차가 발생할 수 있는 형태)
        String rawText = "{"
                + "  \"items\": ["
                + "    {\"name\": \"A\", \"price\": 4500.1},"
                + "    {\"name\": \"B\", \"price\": 2999.9}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "job-9");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        // 7500.000000000001 -> 7500L 정수 노드로 잘 변환되는지 단언
        assertThat(root.get("total_amount").isIntegralNumber()).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(7500L);
    }

    @Test
    @DisplayName("엄격 테스트 1) total_amount: 'NaN' + items 유효 -> 보정되어 total_amount 생성/갱신")
    void strictTest1_NaNTotalAmount_ShouldCalculateSumFromItems() throws Exception {
        // given
        String rawText = "{"
                + "  \"total_amount\": \"NaN\","
                + "  \"items\": ["
                + "    {\"name\": \"Item\", \"price\": 12500}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "strict-job-1");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(12500L);
    }

    @Test
    @DisplayName("엄격 테스트 2) totalAmount: 'abc' + items 유효 -> 보정되어 total_amount 생성")
    void strictTest2_AbcTotalAmount_ShouldCalculateSumFromItems() throws Exception {
        // given
        String rawText = "{"
                + "  \"totalAmount\": \"abc\","
                + "  \"items\": ["
                + "    {\"name\": \"Item\", \"price\": 9900}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "strict-job-2");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(9900L);
    }

    @Test
    @DisplayName("엄격 테스트 3) total_amount: '12,000' -> 유효 총액으로 간주, 보정 미실행")
    void strictTest3_CommaTextTotalAmount_ShouldBeConsideredValidAndNotNormalized() throws Exception {
        // given
        String rawText = "{"
                + "  \"total_amount\": \"12,000\","
                + "  \"items\": ["
                + "    {\"name\": \"Item\", \"price\": 5000}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "strict-job-3");

        // then: 보정 미실행되었으므로 원본 문자열 반환
        assertThat(normalized).isEqualTo(rawText);
    }

    @Test
    @DisplayName("엄격 테스트 4) total_amount: '   ' + totalAmount: 'NaN' + items 유효 -> 보정 실행")
    void strictTest4_BlankAndNaNTotalAmount_ShouldBeNormalized() throws Exception {
        // given
        String rawText = "{"
                + "  \"total_amount\": \"   \","
                + "  \"totalAmount\": \"NaN\","
                + "  \"items\": ["
                + "    {\"name\": \"Item\", \"price\": 15000}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "strict-job-4");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(15000L);
    }
}
