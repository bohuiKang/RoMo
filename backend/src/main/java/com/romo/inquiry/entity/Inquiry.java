package com.romo.inquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Getter
@Entity
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Table(name = "inquiries")
public class Inquiry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 30)
    private Category category;

    // 비회원 문의시 필요. 이메일 체크 시 이메일로 답변했다고 메일 감.
    @Column(name = "email", length = 255)
    private String email;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "answer", columnDefinition = "TEXT")
    private String answer;

    @Column(name = "answered_at")
    private LocalDateTime answeredAt;

    @Column(name = "admin_id")
    private Long adminId;

    @Builder.Default
    @Column(name = "is_public", nullable = false, columnDefinition = "boolean default true")
    private boolean isPublic = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private Status status;

    @Builder.Default
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public enum Status {
        WAITING,
        ANSWERED
    }

    public enum Category {
        ACCOUNT,        // 계정/로그인
        BUG,            // 오류
        FEATURE,        // 기능 요청
        USAGE,          // 사용법 문의
        REPORT,         // 신고
        ETC             // 기타
    }

    public void update(String title, String content, String email) {
        this.title = title;
        this.content = content;
        this.email = email;
    }

    public void updateAnswer(String answer, Long adminId) {
        this.answer = answer;
        this.adminId = adminId;
        this.answeredAt = LocalDateTime.now();
        this.status = Status.ANSWERED;
    }

    public void clearAnswer() {
        this.answer = null;
        this.adminId = null;
        this.answeredAt = null;
        this.status = Status.WAITING;
    }
}
