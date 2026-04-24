package com.romo.term.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
@Schema(description = "약관 동의 요청 DTO")
public class TermAgreementRequest {

    @Schema(description = "동의한 약관 ID 리스트", example = "[1, 2, 3]")
    private List<Long> termIds;
}
