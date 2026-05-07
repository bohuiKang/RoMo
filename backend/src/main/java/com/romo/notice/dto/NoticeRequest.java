package com.romo.notice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * 공지사항 등록/수정 요청 DTO
 */
public record NoticeRequest(

        @NotBlank(message = "제목은 필수입니다.")
        @Size(max = 100, message = "제목은 100자 이내로 입력해 주세요.")
        String title,

        @NotBlank(message = "내용은 필수입니다.")
        @Size(max = 2000000, message = "내용이 너무 깁니다. (최대 200만 자)")
        String content,

        boolean isFloating
) {}
