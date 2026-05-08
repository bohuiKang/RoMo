package com.romo.budget.service;

import com.romo.budget.dto.KeximExchangeRateResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class ExchangeRateService {

    private final RestTemplate restTemplate;

    @Value("${romo.exchange-rate.api-key}")
    private String authKey;

    @Value("${romo.exchange-rate.url}")
    private String apiUrl;

    @Value("${romo.exchange-rate.data-type}")
    private String dataType;

    /**
     * 특정 통화의 매매 기준율을 가져옵니다. (KRW 기준)
     * @param currencyCode 통화 코드 (예: JPY, USD)
     * @param date 조회 날짜 (null일 경우 오늘)
     * @return 환율 (1 외화 당 KRW). 데이터를 찾을 수 없으면 Optional.empty()
     */
    public Optional<BigDecimal> getExchangeRate(String currencyCode, LocalDate date) {
        if ("KRW".equalsIgnoreCase(currencyCode)) {
            return Optional.of(BigDecimal.ONE);
        }

        LocalDate targetDate = date != null ? date : LocalDate.now();
        List<KeximExchangeRateResponse> rates = fetchExchangeRates(targetDate);

        // 만약 비영업일이라 데이터가 없으면 전일 데이터를 시도 (최대 7일 전까지)
        int retryCount = 0;
        while (rates.isEmpty() && retryCount < 7) {
            targetDate = targetDate.minusDays(1);
            rates = fetchExchangeRates(targetDate);
            retryCount++;
        }

        String targetCode = currencyCode.toUpperCase();
        return rates.stream()
                .filter(r -> r.getCurUnit().startsWith(targetCode))
                .findFirst()
                .map(this::parseRate);
    }

    private List<KeximExchangeRateResponse> fetchExchangeRates(LocalDate date) {
        try {
            String dateStr = date.format(DateTimeFormatter.ofPattern("yyyyMMdd"));
            String url = UriComponentsBuilder.fromHttpUrl(apiUrl)
                    .queryParam("authkey", authKey)
                    .queryParam("searchdate", dateStr)
                    .queryParam("data", dataType)
                    .build()
                    .toUriString();

            KeximExchangeRateResponse[] response = restTemplate.getForObject(url, KeximExchangeRateResponse[].class);
            if (response == null || response.length == 0) {
                return Collections.emptyList();
            }
            return Arrays.asList(response);
        } catch (Exception e) {
            log.error("Failed to fetch exchange rates from Kexim API", e);
            return Collections.emptyList();
        }
    }

    private BigDecimal parseRate(KeximExchangeRateResponse response) {
        // "1,234.56" 포맷 대응을 위해 콤마 제거
        String rateStr = response.getDealBasR().replace(",", "");
        BigDecimal rate = new BigDecimal(rateStr);

        // JPY(100), IDR(100) 등 100단위 통화인 경우 100으로 나눔
        if (response.getCurUnit().contains("(100)")) {
            return rate.divide(new BigDecimal("100"), 6, RoundingMode.HALF_UP);
        }
        return rate;
    }
}
