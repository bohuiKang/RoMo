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

    @Test
    @DisplayName("extractTotalAmount 테스트: totalAmount/total_amount 유효한 존재 -> 그대로 사용")
    void extractTotalAmount_ShouldUseValidTotalAmount() {
        // totalAmount 존재
        String json1 = "{\"totalAmount\": 5000, \"items\": [{\"price\": 1000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json1)).isEqualTo(5000.0);

        // total_amount 존재
        String json2 = "{\"total_amount\": 6500.5, \"items\": [{\"price\": 1000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json2)).isEqualTo(6500.5);

        // 문자열 형태 유효 숫자
        String json3 = "{\"totalAmount\": \"7,000 \", \"items\": [{\"price\": 1000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json3)).isEqualTo(7000.0);
    }

    @Test
    @DisplayName("extractTotalAmount 테스트: totalAmount null 또는 total_amount null -> items[].price 합산 사용")
    void extractTotalAmount_NullValue_ShouldSumItems() {
        String json1 = "{\"totalAmount\": null, \"items\": [{\"price\": 1500}, {\"price\": \"2,500\"}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json1)).isEqualTo(4000.0);

        String json2 = "{\"total_amount\": null, \"items\": [{\"price\": 3000}, {\"price\": -500}]}"; // 음수는 0 처리
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json2)).isEqualTo(3000.0);
    }

    @Test
    @DisplayName("extractTotalAmount 테스트: totalAmount 비유효 문자열(\"\", \" \", \"NaN\", \"abc\", {}, []) -> items[].price 합산 사용")
    void extractTotalAmount_InvalidValues_ShouldSumItems() {
        // 빈 문자열 ""
        String json1 = "{\"totalAmount\": \"\", \"items\": [{\"price\": 1000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json1)).isEqualTo(1000.0);

        // 공백 " "
        String json2 = "{\"totalAmount\": \" \", \"items\": [{\"price\": 1000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json2)).isEqualTo(1000.0);

        // "NaN"
        String json3 = "{\"totalAmount\": \"NaN\", \"items\": [{\"price\": 2000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json3)).isEqualTo(2000.0);

        // "abc"
        String json4 = "{\"totalAmount\": \"abc\", \"items\": [{\"price\": 3000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json4)).isEqualTo(3000.0);

        // 빈 객체 {}
        String json5 = "{\"totalAmount\": {}, \"items\": [{\"price\": 4000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json5)).isEqualTo(4000.0);

        // 빈 배열 []
        String json6 = "{\"totalAmount\": [], \"items\": [{\"price\": 5000}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json6)).isEqualTo(5000.0);
    }

    @Test
    @DisplayName("extractTotalAmount 테스트: items 없음/파싱 실패 -> null 반환 (예외 미전파)")
    void extractTotalAmount_NoItemsOrParsingError_ShouldReturnNull() {
        // items 없음
        String json1 = "{\"totalAmount\": \"NaN\"}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json1)).isNull();

        // 파싱 실패
        String invalidJson = "Not a JSON";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(invalidJson)).isNull();
    }

    @Test
    @DisplayName("extractTotalAmount 테스트: totalAmount 비유효('NaN') + total_amount 유효 -> total_amount 값 반환")
    void extractTotalAmount_InvalidTotalAmount_ValidTotalAmountSnakeCase_ShouldUseTotalAmountSnakeCase() {
        // totalAmount가 존재하지만 비유효("NaN"), total_amount는 유효 숫자
        String json = "{\"totalAmount\": \"NaN\", \"total_amount\": 12345, \"items\": [{\"price\": 500}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json)).isEqualTo(12345.0);
    }

    @Test
    @DisplayName("extractTotalAmount 테스트: totalAmount 빈 문자열('') + total_amount 유효 -> total_amount 값 반환")
    void extractTotalAmount_EmptyTotalAmount_ValidTotalAmountSnakeCase_ShouldUseTotalAmountSnakeCase() {
        String json = "{\"totalAmount\": \"\", \"total_amount\": 9900, \"items\": [{\"price\": 200}]}";
        assertThat(RawTextTotalAmountNormalizer.extractTotalAmount(json)).isEqualTo(9900.0);
    }

    @Test
    @DisplayName("STT 수량 반영 테스트 a) STT payload + quantity 숫자값(예: 2) => 합계에 배수 반영")
    void sttQuantityTest_NumericQuantity_ShouldMultiply() throws Exception {
        // given: jobId가 stt_로 시작하며, quantity가 숫자 2인 경우
        String rawText = "{"
                + "  \"items\": ["
                + "    {\"name\": \"Americano\", \"price\": 4000, \"quantity\": 2}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "stt_job_1");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(8000L); // 4000 * 2
    }

    @Test
    @DisplayName("STT 수량 반영 테스트 b) STT payload + quantity 문자열(예: \"3\") => 파싱 후 반영")
    void sttQuantityTest_StringQuantity_ShouldParseAndMultiply() throws Exception {
        // given: jobId가 stt_로 시작하며, quantity가 문자열 "3"인 경우
        String rawText = "{"
                + "  \"items\": ["
                + "    {\"name\": \"Cookie\", \"price\": 2500, \"quantity\": \"3\"}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "stt_job_2");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(7500L); // 2500 * 3
    }

    @Test
    @DisplayName("STT 수량 반영 테스트 c) STT payload + quantity 0/음수/NaN/빈값 => 1로 fail-safe 처리 반영")
    void sttQuantityTest_InvalidQuantity_ShouldFallbackToOne() throws Exception {
        // given 1: quantity가 0인 경우
        String rawTextZero = "{\"items\": [{\"name\": \"A\", \"price\": 1000, \"quantity\": 0}]}";
        String normalizedZero = RawTextTotalAmountNormalizer.normalize(rawTextZero, "stt_job_3_1");
        JsonNode rootZero = objectMapper.readTree(normalizedZero);
        assertThat(rootZero.get("total_amount").asLong()).isEqualTo(1000L); // 1000 * 1

        // given 2: quantity가 음수(-5)인 경우
        String rawTextNegative = "{\"items\": [{\"name\": \"A\", \"price\": 1000, \"quantity\": -5}]}";
        String normalizedNegative = RawTextTotalAmountNormalizer.normalize(rawTextNegative, "stt_job_3_2");
        JsonNode rootNegative = objectMapper.readTree(normalizedNegative);
        assertThat(rootNegative.get("total_amount").asLong()).isEqualTo(1000L); // 1000 * 1

        // given 3: quantity가 \"NaN\"인 경우
        String rawTextNaN = "{\"items\": [{\"name\": \"A\", \"price\": 1000, \"quantity\": \"NaN\"}]}";
        String normalizedNaN = RawTextTotalAmountNormalizer.normalize(rawTextNaN, "stt_job_3_3");
        JsonNode rootNaN = objectMapper.readTree(normalizedNaN);
        assertThat(rootNaN.get("total_amount").asLong()).isEqualTo(1000L); // 1000 * 1

        // given 4: quantity가 \"\" (빈값)인 경우
        String rawTextEmpty = "{\"items\": [{\"name\": \"A\", \"price\": 1000, \"quantity\": \"\"}]}";
        String normalizedEmpty = RawTextTotalAmountNormalizer.normalize(rawTextEmpty, "stt_job_3_4");
        JsonNode rootEmpty = objectMapper.readTree(normalizedEmpty);
        assertThat(rootEmpty.get("total_amount").asLong()).isEqualTo(1000L); // 1000 * 1
    }

    @Test
    @DisplayName("STT 수량 반영 테스트 d) 비-STT payload에서는 quantity가 있어도 price만 합산(기존 정책 유지) 확인")
    void nonSttQuantityTest_ShouldIgnoreQuantityAndSumPriceOnly() throws Exception {
        // given: jobId가 stt로 시작하지 않음 (예: "ocr_job_1"), merchant_name이 존재하여 비-STT로 판단됨
        String rawText = "{"
                + "  \"merchant_name\": \"Starbucks\","
                + "  \"items\": ["
                + "    {\"name\": \"Americano\", \"price\": 4000, \"quantity\": 2}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "ocr_job_1");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(4000L); // quantity 2를 무시하고 4000원만 반영
    }

    @Test
    @DisplayName("STT 판별 보강 테스트 a) jobId는 STT 아님 + parse_method 존재 => STT로 판별되어 quantity 반영")
    void determineIsSttTest_NotSttJobIdButHasParseMethod_ShouldBeStt() throws Exception {
        // given: jobId가 "ocr_job"이고 stt_가 아니지만, parse_method 필드가 존재
        String rawText = "{"
                + "  \"parse_method\": \"RULE_BASED\","
                + "  \"items\": ["
                + "    {\"name\": \"Americano\", \"price\": 4000, \"quantity\": 2}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "ocr_job");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(8000L); // STT로 판별되어 quantity 2 반영
    }

    @Test
    @DisplayName("STT 판별 보강 테스트 b) jobId null + parse_method 없음 + merchant_name 없음 + quantity 존재 => STT로 판별")
    void determineIsSttTest_NullJobIdNoMerchantNameWithQuantity_ShouldBeStt() throws Exception {
        // given: jobId가 null이고, parse_method와 merchant_name 모두 없지만 items에 quantity 존재
        String rawText = "{"
                + "  \"items\": ["
                + "    {\"name\": \"Cookie\", \"price\": 2500, \"quantity\": 3}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, null);

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(7500L); // STT로 판별되어 quantity 3 반영
    }

    @Test
    @DisplayName("STT 판별 보강 테스트 c) jobId STT 아님 + parse_method 없음 + merchant_name 존재 + quantity 존재 => 비-STT 유지(수량 무시)")
    void determineIsSttTest_NotSttJobIdNoParseMethodWithMerchantName_ShouldBeNonStt() throws Exception {
        // given: jobId가 "ocr_job"이고 parse_method는 없지만 merchant_name이 존재, items에 quantity 존재
        String rawText = "{"
                + "  \"merchant_name\": \"Starbucks\","
                + "  \"items\": ["
                + "    {\"name\": \"Americano\", \"price\": 4000, \"quantity\": 2}"
                + "  ]"
                + "}";

        // when
        String normalized = RawTextTotalAmountNormalizer.normalize(rawText, "ocr_job");

        // then
        JsonNode root = objectMapper.readTree(normalized);
        assertThat(root.has("total_amount")).isTrue();
        assertThat(root.get("total_amount").asLong()).isEqualTo(4000L); // 비-STT로 판별되어 quantity 2 무시
    }
}
