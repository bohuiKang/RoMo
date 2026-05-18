package com.romo.budget.service;

import com.romo.budget.dto.KeximExchangeRateResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class ExchangeRateService {

    private final KeximApiClient keximApiClient;
    private final org.springframework.web.client.RestTemplate restTemplate;

    /**
     * 특정 통화의 매매 기준율을 가져옵니다. (KRW 기준)
     * @param currencyCode 통화 코드 (예: JPY, USD)
     * @param date 조회 날짜 (null일 경우 오늘)
     * @return 환율 (1 외화 당 KRW). 데이터를 찾을 수 없으면 Optional.empty()
     */
    @org.springframework.cache.annotation.Cacheable(value = "exchangeRates", key = "#currencyCode + '-' + (#date ?: T(java.time.LocalDate).now())", unless = "#result.isEmpty()")
    public Optional<BigDecimal> getExchangeRate(String currencyCode, LocalDate date) {
        if ("KRW".equalsIgnoreCase(currencyCode)) {
            return Optional.of(BigDecimal.ONE);
        }

        LocalDate targetDate = date != null ? date : LocalDate.now();
        List<KeximExchangeRateResponse> rates = keximApiClient.fetchExchangeRates(targetDate);

        // 만약 비영업일이라 데이터가 없으면 전일 데이터를 시도 (최대 7일 전까지)
        int retryCount = 0;
        while (rates.isEmpty() && retryCount < 7) {
            targetDate = targetDate.minusDays(1);
            rates = keximApiClient.fetchExchangeRates(targetDate);
            retryCount++;
        }

        String targetCode = currencyCode.toUpperCase();
        String keximTargetCode = "CNY".equals(targetCode) ? "CNH" : targetCode;

        Optional<BigDecimal> rateOpt = rates.stream()
                .filter(r -> r.getCurUnit() != null && r.getCurUnit().startsWith(keximTargetCode))
                .findFirst()
                .map(this::parseRate);

        if (rateOpt.isPresent()) {
            return rateOpt;
        }

        // Kexim API에 없는 통화(VND, PHP, TWD 등)는 대체 오픈 API 사용
        try {
            String url = "https://open.er-api.com/v6/latest/" + targetCode;
            java.util.Map<String, Object> response = restTemplate.getForObject(url, java.util.Map.class);
            if (response != null && "success".equals(response.get("result"))) {
                java.util.Map<String, Number> erRates = (java.util.Map<String, Number>) response.get("rates");
                if (erRates != null && erRates.containsKey("KRW")) {
                    return Optional.of(new BigDecimal(erRates.get("KRW").toString()));
                }
            }
        } catch (Exception e) {
            log.warn("Failed to fetch fallback exchange rate for {}", targetCode, e);
        }

        return Optional.empty();
    }

    private BigDecimal parseRate(KeximExchangeRateResponse response) {
        try {
            if (response.getDealBasR() == null) return null;
            // "1,234.56" 포맷 대응을 위해 콤마 제거
            String rateStr = response.getDealBasR().replace(",", "");
            BigDecimal rate = new BigDecimal(rateStr);

        // JPY(100), IDR(100) 등 100단위 통화인 경우 100으로 나눔
        if (response.getCurUnit().contains("(100)")) {
            return rate.divide(new BigDecimal("100"), 6, RoundingMode.HALF_UP);
        }
            return rate;
        } catch (Exception e) {
            log.warn("Failed to parse exchange rate for unit: {}", response.getCurUnit());
            return null;
        }
    }
}
