package com.romo.member.entity;

import com.romo.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(
        name = "members",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_members_plan_user", columnNames = {"plan_id", "user_id"})
        }
)
public class Member extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "plan_id", nullable = false)
    private Long planId;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "display_name", length = 50)
    private String displayName;

    @Enumerated(EnumType.STRING)
    @Column(name = "member_type", nullable = false, length = 20)
    private MemberType type;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private MemberStatus status;

    @Column(name = "left_at")
    private LocalDateTime leftAt;

    @Column(name = "removed_at")
    private LocalDateTime removedAt;

    @Builder
    public Member(Long planId, Long userId) {
        this.planId = planId;
        this.userId = userId;
        this.displayName = null;
        this.type = MemberType.REAL;
        this.status = MemberStatus.ACTIVE;
        this.leftAt = null;
        this.removedAt = null;
    }

    public static Member createTemp(Long planId, String displayName) {
        Member member = new Member();
        member.planId = planId;
        member.displayName = displayName;
        member.type = MemberType.TEMP;
        member.status = MemberStatus.ACTIVE;
        return member;
    }

    public void updateTempName(String displayName) {
        if (this.type == MemberType.TEMP) {
            this.displayName = displayName;
        }
    }

    public void matchWithRealUser(Long userId, String username) {
        if (this.type == MemberType.TEMP) {
            this.userId = userId;
            this.type = MemberType.REAL;
            this.displayName = username;
        }
    }

    public void activate() {
        this.status = MemberStatus.ACTIVE;
        this.leftAt = null;
        this.removedAt = null;
    }

    public void leave() {
        this.status = MemberStatus.LEFT;
        this.leftAt = LocalDateTime.now();
    }

    public void remove() {
        this.status = MemberStatus.REMOVED;
        this.removedAt = LocalDateTime.now();
    }
}
