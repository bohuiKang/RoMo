package com.romo.faq.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class FaqRequest {
    private Long id; // 순서 변경 시 사용
    private String category;
    private String question;
    private String answer;
    private Integer displayOrder;
    private Boolean isVisible;
}
