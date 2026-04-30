package com.romo.faq.entity;

import java.time.LocalDateTime;
import jakarta.persistence.*;
import lombok.*;

@Getter
@Entity
@Builder
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "faqs")
public class Faq {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 20)
    private Category category;
    
    @Column(name = "question", length = 255)
    private String question;

    @Column(name = "answer", columnDefinition = "TEXT")
    private String answer;

    @Column(name = "display_order")
    private Integer displayOrder;

    @Column(name = "is_visible")
    private Boolean isVisible;

    @Builder.Default
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Builder.Default
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    /**
     * [FAQ 정보 업데이트]
     */
    public void update(Category category, String question, String answer, Integer displayOrder, Boolean isVisible) {
        this.category = category;
        this.question = question;
        this.answer = answer;
        this.displayOrder = displayOrder;
        this.isVisible = isVisible;
        this.updatedAt = LocalDateTime.now();
    }

    /**
     * [조회 순서 업데이트]
     */
    public void updateOrder(Integer displayOrder) {
        this.displayOrder = displayOrder;
        this.updatedAt = LocalDateTime.now();
    }

    public enum Category {
        PAYMENT,    // 결제
        SETTLEMENT, // 정산
        ACCOUNT,    // 계정
        PLAN,       // 플랜/여행
        EXPENSE,    // 지출
        MEMBER,     // 멤버
        NOTIFICATION, // 알림
        SECURITY,   // 보안
        OTHER       // 기타
    }
}
