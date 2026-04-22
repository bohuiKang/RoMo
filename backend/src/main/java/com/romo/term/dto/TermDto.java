package com.romo.term.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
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
    @Schema(description = "약관 응답 DTO")
    public static class TermResponse {
        
        @Schema(description = "약관 ID", example = "1")
        private Long id;

        @Schema(description = "약관 제목", example = "서비스 이용약관")
        private String title;

        @Schema(description = "약관 내용", example = "제 1조...")
        private String content;

        @Schema(description = "약관 버전", example = "v1.0")
        private String version;

        @Schema(description = "필수 동의 여부", example = "true")
        private Boolean isRequired;

        @Schema(description = "활성화 여부", example = "true")
        private Boolean isActive;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "약관 동의 요청 DTO")
    public static class TermAgreementRequest {

        @Schema(description = "동의한 약관 ID 리스트", example = "[1, 2, 3]")
        private List<Long> termIds;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "약관 생성 요청 DTO")
    public static class TermCreateRequest {
        
        @NotBlank(message = "약관 제목을 입력해주세요.")
        @Size(max = 100, message = "제목은 100자 이내여야 합니다.")
        @Schema(description = "약관 제목", example = "서비스 이용약관")
        private String title;

        @NotBlank(message = "약관 내용을 입력해주세요.")
        @Schema(description = "약관 내용", example = "제 1조...")
        private String content;

        @NotBlank(message = "약관 버전을 입력해주세요.")
        @Size(max = 20, message = "버전은 20자 이내여야 합니다.")
        @Schema(description = "약관 버전", example = "v1.0")
        private String version;

        @NotNull(message = "필수 동의 여부를 선택해주세요.")
        @Schema(description = "필수 동의 여부", example = "true")
        private Boolean isRequired;

        @NotNull(message = "활성화 여부를 선택해주세요.")
        @Schema(description = "활성화 여부", example = "true")
        private Boolean isActive;
    }
}
