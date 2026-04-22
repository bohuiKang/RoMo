package com.romo.inquiry.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class InquiryAnswerRequest {
    
    @NotBlank(message = "답변 내용을 입력해주세요.")
    @Size(max = 5000, message = "답변은 5000자 이내로 입력해주세요.")
    @Schema(description = "관리자 답변 내용", example = "확인 결과 일시적인 서버 오류였습니다. 다시 시도해 주시면 감사하겠습니다.")
    private String answer;
}
