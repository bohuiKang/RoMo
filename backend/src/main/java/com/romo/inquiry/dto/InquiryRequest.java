package com.romo.inquiry.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class InquiryRequest {
    
    @NotBlank(message = "제목을 입력해주세요.")
    @Schema(description = "문의 제목", example = "초대가 안돼요")
    private String title;

    @NotBlank(message = "내용을 입력해주세요.")
    @Schema(description = "문의 내용", example = "초대 링크를 눌러도 반응이 없습니다.")
    private String content;

    @Schema(description = "비회원 문의용 이메일(선택한 경우 메일로 답변, 하이퍼링크로 답변 확인)", example = "user@example.com")
    private String email;

    @Schema(description = "공개 여부 (true: 공개, false: 비공개)", example = "true")
    private boolean isPublic = true;

    @Schema(description = "문의 유형", example = "ACCOUNT")
    private String category;
}
