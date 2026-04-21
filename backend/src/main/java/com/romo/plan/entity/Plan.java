package com.romo.plan.entity;

import com.romo.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 플랜 엔티티
 * - createdAt, updatedAt은 BaseEntity에서 JPA Auditing으로 자동 관리
 */
@Getter
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "plans")
public class Plan extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", nullable = false, length = 100)
    private String title;

    @Column(name = "thumbnail")
    private String thumbnail;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 20)
    private PlanType type;

    @Column(name = "total_budget", precision = 15, scale = 2)
    private BigDecimal totalBudget;

    @Column(name = "total_spent", precision = 15, scale = 2)
    private BigDecimal totalSpent;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private PlanStatus status;

    @Column(name = "share_url")
    private String shareUrl;

    @Column(name = "plan_start")
    private LocalDate planStart;

    @Column(name = "plan_end")
    private LocalDate planEnd;

    @Builder
    public Plan(
            String title,
            String thumbnail,
            Long ownerId,
            PlanType type,
            BigDecimal totalBudget,
            LocalDate planStart,
            LocalDate planEnd
    ) {
        this.title = title;
        this.thumbnail = thumbnail;
        this.ownerId = ownerId;
        this.type = type;
        this.totalBudget = totalBudget != null ? totalBudget : BigDecimal.ZERO;
        this.totalSpent = BigDecimal.ZERO;
        this.status = PlanStatus.ACTIVE;
        this.planStart = planStart;
        this.planEnd = planEnd;
    }

    public void update(
            String title,
            String thumbnail,
            PlanType type,
            BigDecimal totalBudget,
            LocalDate planStart,
            LocalDate planEnd
    ) {
        this.title = title;
        this.thumbnail = thumbnail;
        this.type = type;
        this.totalBudget = totalBudget != null ? totalBudget : BigDecimal.ZERO;
        this.planStart = planStart;
        this.planEnd = planEnd;
    }

    public void changeStatus(PlanStatus status) {
        this.status = status;
    }

    public void updateTotalSpent(BigDecimal totalSpent) {
        this.totalSpent = totalSpent != null ? totalSpent : BigDecimal.ZERO;
    }

    public void updateShareUrl(String shareUrl) {
        this.shareUrl = shareUrl;
    }
}