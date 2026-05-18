package com.romo.expense.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.util.StringUtils;

@Slf4j
public class RawTextTotalAmountNormalizer {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    /**
     * AI 분석 결과 rawText JSON 문자열에서 total_amount와 totalAmount가 모두 누락되었거나 유효하지 않은 경우,
     * items[].price 합계를 계산하여 total_amount 필드에 주입하여 보정한 뒤 JSON 문자열로 반환합니다.
     *
     * @param rawText 원본 JSON 문자열
     * @param jobId   디버깅용 jobId
     * @return 보정 처리된 JSON 문자열 (파싱 실패 또는 조건 불충족 시 원문 반환)
     */
    public static String normalize(String rawText, String jobId) {
        if (!StringUtils.hasText(rawText)) {
            return rawText;
        }

        String trimmed = rawText.trim();
        if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
            return rawText;
        }

        try {
            JsonNode root = OBJECT_MAPPER.readTree(trimmed);
            if (!root.isObject()) {
                return rawText;
            }

            ObjectNode objectNode = (ObjectNode) root;

            // 1) total_amount 또는 totalAmount 필드의 유효성 검사
            boolean hasValidTotal = false;

            if (root.has("total_amount")) {
                if (isValidTotalNode(root.get("total_amount"))) {
                    hasValidTotal = true;
                }
            }

            if (root.has("totalAmount")) {
                if (isValidTotalNode(root.get("totalAmount"))) {
                    hasValidTotal = true;
                }
            }

            // 이미 유효한 기존 총액 값이 존재하면 원문 그대로 보존
            if (hasValidTotal) {
                return rawText;
            }

            // 2) items 필드 파싱 및 합산 처리
            JsonNode itemsNode = root.get("items");
            if (itemsNode == null || !itemsNode.isArray() || itemsNode.isEmpty()) {
                return rawText;
            }

            double sum = 0.0;
            boolean hasAtLeastOnePrice = false;

            for (JsonNode item : itemsNode) {
                if (item.isObject() && item.has("price")) {
                    JsonNode priceNode = item.get("price");
                    if (priceNode != null && !priceNode.isNull()) {
                        double price = 0.0;
                        if (priceNode.isNumber()) {
                            double rawPrice = priceNode.asDouble();
                            price = rawPrice < 0.0 ? 0.0 : rawPrice; // 음수는 0원 치환
                            hasAtLeastOnePrice = true;
                        } else if (priceNode.isTextual()) {
                            price = parsePrice(priceNode.asText());
                            hasAtLeastOnePrice = true;
                        }
                        sum += price;
                    }
                }
            }

            // items 내에 유효한 price 필드가 최소 한 번 이상 존재한 경우에만 보정 대상
            if (hasAtLeastOnePrice) {
                if (sum < 0.0) {
                    sum = 0.0;
                }

                // 부동소수점 오차 정밀 방어 (Math.abs(sum - Math.rint(sum)) < 1e-9)
                double rintSum = Math.rint(sum);
                if (Math.abs(sum - rintSum) < 1e-9) {
                    objectNode.put("total_amount", (long) rintSum);
                } else {
                    objectNode.put("total_amount", sum);
                }

                // PII-Free 로깅: jobId, applied=true, reason만 안전하게 출력
                log.info("[RAW-TEXT-NORMALIZER] Normalization applied. jobId={}, applied=true, reason=total_amount_missing_or_invalid", jobId);
                return OBJECT_MAPPER.writeValueAsString(objectNode);
            }

        } catch (Exception e) {
            // 어떤 경우에도 예외로 전체 분석 플로우를 깨지 않도록 fail-safe 격리
            log.warn("[RAW-TEXT-NORMALIZER] Failed to normalize rawText. jobId={}, applied=false, reason=parsing_exception", jobId);
        }

        return rawText;
    }

    /**
     * 총액 노드의 유효성을 판단합니다.
     * 1) 숫자 타입(number) 값은 유효 (0 포함)
     * 2) 문자열 타입은 숫자 파싱 성공 시(음수가 아니고, NaN이 아닌 경우)에만 유효
     * 3) 그 외의 노드(null, array, object 등)는 모두 무효
     */
    private static boolean isValidTotalNode(JsonNode node) {
        if (node == null || node.isNull()) {
            return false;
        }
        if (node.isNumber()) {
            return true;
        }
        if (node.isTextual()) {
            String text = node.asText();
            String cleaned = text.replace(",", "").replaceAll("\\s+", "");
            if (cleaned.isEmpty() || "NaN".equalsIgnoreCase(cleaned)) {
                return false;
            }
            try {
                double parsed = Double.parseDouble(cleaned);
                return parsed >= 0.0; // 0 이상인 수치여야 유효 (음수 총액은 무효)
            } catch (NumberFormatException e) {
                return false;
            }
        }
        return false;
    }

    /**
     * 문자열 가격을 안전하게 파싱합니다. 콤마와 모든 공백을 제거하고 Double 파싱을 수행합니다.
     * 문자열 "NaN" 이거나 파싱 실패, 혹은 음수인 경우 0.0으로 안전 치환(Fail-safe)합니다.
     */
    private static double parsePrice(String text) {
        if (text == null) {
            return 0.0;
        }
        // 콤마(,)와 모든 공백 문자 제거
        String cleaned = text.replace(",", "").replaceAll("\\s+", "");
        if (cleaned.isEmpty() || "NaN".equalsIgnoreCase(cleaned)) {
            return 0.0;
        }
        try {
            double price = Double.parseDouble(cleaned);
            return price < 0.0 ? 0.0 : price; // 음수는 0원 치환 정책 반영
        } catch (NumberFormatException e) {
            return 0.0;
        }
    }
}
