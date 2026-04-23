package com.romo.faq.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class FaqRequest {
    @Schema(description = "FAQ ID (순서 변경 시 사용)")
    private Long id;

    @NotBlank(message = "카테고리를 선택해주세요.")
    @Schema(description = "카테고리", example = "PAYMENT")
    private String category;

    @NotBlank(message = "질문을 입력해주세요.")
    @Size(max = 255, message = "질문은 255자 이내로 입력해주세요.")
    @Schema(description = "질문 내용", example = "멤버 추가는 어떻게 하나요?")
    private String question;

    @NotBlank(message = "답변을 입력해주세요.")
    @Size(max = 5000, message = "답변은 5000자 이내로 입력해주세요.")
    @Schema(description = "답변 내용", example = "대시보드 우측 상단의 + 버튼을 클릭하여 멤버를 추가할 수 있습니다.")
    private String answer;

    @NotNull(message = "표시 순서를 입력해주세요.")
    @Schema(description = "표시 순서", example = "1")
    private Integer displayOrder;

    @NotNull(message = "공개 여부를 선택해주세요.")
    @Schema(description = "공개 여부", example = "true")
    private Boolean isVisible;
}
