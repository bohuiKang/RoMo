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

            boolean isStt = determineIsStt(root, jobId);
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

                        int quantity = 1;
                        if (isStt && item.has("quantity")) {
                            JsonNode quantityNode = item.get("quantity");
                            if (quantityNode != null && !quantityNode.isNull()) {
                                if (quantityNode.isNumber()) {
                                    int rawQuantity = quantityNode.asInt();
                                    quantity = rawQuantity < 1 ? 1 : rawQuantity;
                                } else if (quantityNode.isTextual()) {
                                    quantity = parseQuantity(quantityNode.asText());
                                }
                            }
                        }

                        sum += price * quantity;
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

    /**
     * 문자열 수량을 안전하게 파싱합니다. 콤마와 모든 공백을 제거하고 int 파싱을 수행합니다.
     * 문자열 "NaN" 이거나 파싱 실패, 혹은 음수인 경우 1로 안전 치환(Fail-safe)합니다.
     */
    private static int parseQuantity(String text) {
        if (text == null) {
            return 1;
        }
        String cleaned = text.replace(",", "").replaceAll("\\s+", "");
        if (cleaned.isEmpty() || "NaN".equalsIgnoreCase(cleaned)) {
            return 1;
        }
        try {
            int quantity = Integer.parseInt(cleaned);
            return quantity < 1 ? 1 : quantity; // 음수나 0은 1개 치환 정책 반영
        } catch (NumberFormatException e) {
            return 1;
        }
    }

    /**
     * AI 분석 결과 rawText JSON 문자열에서 totalAmount를 추출합니다.
     *
     * @param rawText 정규화된 JSON 문자열
     * @return 추출된 총액 (파싱 실패 또는 조건 불충족 시 null 반환)
     */
    public static Double extractTotalAmount(String rawText) {
        if (!StringUtils.hasText(rawText)) {
            return null;
        }
        try {
            JsonNode root = OBJECT_MAPPER.readTree(rawText.trim());
            if (!root.isObject()) {
                return null;
            }

            // totalAmount, total_amount 를 각각 독립 검사해 첫 번째 유효값을 반환합니다.
            // 첫 번째 필드가 존재해도 비유효(NaN, "", {} 등)하면 두 번째 필드를 반드시 확인합니다.
            Double resolvedTotal = resolveFirstValidTotalField(root, "totalAmount", "total_amount");
            if (resolvedTotal != null) {
                return resolvedTotal;
            }

            // 누락되었거나 비유효한 경우 items 합산 반환
            JsonNode itemsNode = root.get("items");
            if (itemsNode == null || !itemsNode.isArray() || itemsNode.isEmpty()) {
                return null;
            }

            boolean isStt = determineIsStt(root, null);
            double sum = 0.0;
            boolean hasAtLeastOnePrice = false;

            for (JsonNode item : itemsNode) {
                if (item.isObject() && item.has("price")) {
                    JsonNode priceNode = item.get("price");
                    if (priceNode != null && !priceNode.isNull()) {
                        double price = 0.0;
                        if (priceNode.isNumber()) {
                            double rawPrice = priceNode.asDouble();
                            price = rawPrice < 0.0 ? 0.0 : rawPrice;
                            hasAtLeastOnePrice = true;
                        } else if (priceNode.isTextual()) {
                            price = parsePrice(priceNode.asText());
                            hasAtLeastOnePrice = true;
                        }

                        int quantity = 1;
                        if (isStt && item.has("quantity")) {
                            JsonNode quantityNode = item.get("quantity");
                            if (quantityNode != null && !quantityNode.isNull()) {
                                if (quantityNode.isNumber()) {
                                    int rawQuantity = quantityNode.asInt();
                                    quantity = rawQuantity < 1 ? 1 : rawQuantity;
                                } else if (quantityNode.isTextual()) {
                                    quantity = parseQuantity(quantityNode.asText());
                                }
                            }
                        }

                        sum += price * quantity;
                    }
                }
            }

            if (hasAtLeastOnePrice) {
                return sum < 0.0 ? 0.0 : sum;
            }
        } catch (Exception e) {
            log.warn("[RAW-TEXT-NORMALIZER] Failed to extract totalAmount from rawText. Reason={}", e.getMessage());
        }
        return null;
    }

    /**
     * JSON 루트 노드에서 지정된 필드명 순서대로 독립적으로 유효값을 탐색합니다.
     * 첫 번째 필드가 존재하더라도 비유효(NaN, 빈 문자열, null, 객체, 배열 등)하면
     * 다음 필드의 유효값을 반드시 확인합니다.
     *
     * @param root       파싱된 JSON 객체
     * @param fieldNames 우선순위 순서의 필드명 목록
     * @return 첫 번째로 발견한 유효 숫자값, 없으면 null
     */
    private static Double resolveFirstValidTotalField(JsonNode root, String... fieldNames) {
        for (String fieldName : fieldNames) {
            if (!root.has(fieldName)) {
                continue;
            }
            JsonNode node = root.get(fieldName);
            if (!isValidTotalNode(node)) {
                continue;
            }
            if (node.isNumber()) {
                return node.asDouble();
            } else if (node.isTextual()) {
                return parsePrice(node.asText());
            }
        }
        return null;
    }

    /**
     * 다중 신호 기반으로 STT 여부를 판별합니다.
     * 1) jobId가 있고 stt_로 시작하면 STT
     * 2) 또는 payload에 parse_method 필드가 있으면 STT
     * 3) 또는 payload에 merchant_name이 없고, items 중 하나라도 quantity 필드가 있으면 STT
     */
    private static boolean determineIsStt(JsonNode root, String jobId) {
        if (jobId != null && jobId.startsWith("stt_")) {
            return true;
        }
        if (root.has("parse_method")) {
            return true;
        }
        if (!root.has("merchant_name")) {
            JsonNode itemsNode = root.get("items");
            if (itemsNode != null && itemsNode.isArray()) {
                for (JsonNode item : itemsNode) {
                    if (item.isObject() && item.has("quantity")) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
}
