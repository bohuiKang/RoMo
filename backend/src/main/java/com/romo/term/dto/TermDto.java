package com.romo.term.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

public class TermDto {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TermResponse {
        private Long id;
        private String title;
        private String content;
        private String version;
        private Boolean isRequired;
        private Boolean isActive;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TermAgreementRequest {
        private List<Long> termIds;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TermCreateRequest {
        private String title;
        private String content;
        private String version;
        private Boolean isRequired;
        private Boolean isActive;
    }
}
