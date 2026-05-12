package com.romo.budget.service;

import com.romo.budget.dto.KeximExchangeRateResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class KeximApiClient {

    private final RestTemplate restTemplate;

    @Value("${romo.exchange-rate.api-key}")
    private String authKey;

    @Value("${romo.exchange-rate.url}")
    private String apiUrl;

    @Value("${romo.exchange-rate.data-type}")
    private String dataType;

    /**
     * 한국수출입은행 API를 통해 특정 날짜의 환율 리스트를 가져옵니다.
     * 결과는 날짜별로 캐싱되며, 데이터가 비어있는 경우(주말, 11시 이전 등)에는 캐싱하지 않습니다.
     */
    @Cacheable(value = "keximRates", key = "#date", unless = "#result == null || #result.isEmpty()")
    public List<KeximExchangeRateResponse> fetchExchangeRates(LocalDate date) {
        log.info("Fetching exchange rates from Kexim API for date: {}", date);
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
}
