package com.romo.notice.dto;

import com.romo.notice.entity.Notice;
import java.time.LocalDateTime;

/**
 * 공지사항 응답 DTO
 */
public record NoticeResponse(
        Long id,
        String title,
        String content,
        String authorNickname,
        LocalDateTime createdAt,
        boolean isFloating
) {
    public static NoticeResponse from(Notice notice) {
        return new NoticeResponse(
                notice.getId(),
                notice.getTitle(),
                notice.getContent(),
                notice.getAuthor() != null ? notice.getAuthor().getUsername() : "관리자",
                notice.getCreatedAt(),
                notice.isFloating()
        );
    }
}
