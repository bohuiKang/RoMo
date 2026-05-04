package com.romo.term.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Schema(description = "공개 약관 응답 DTO")
public class TermResponse {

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

    @Schema(description = "생성일", example = "2024-05-04T00:00:00")
    private LocalDateTime createdAt;

    @Builder
    public TermResponse(Long id, String title, String content, String version, Boolean isRequired, LocalDateTime createdAt) {
        this.id = id;
        this.title = title;
        this.content = content;
        this.version = version;
        this.isRequired = isRequired;
        this.createdAt = createdAt;
    }
}
