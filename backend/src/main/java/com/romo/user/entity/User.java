package com.romo.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Getter
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "email", length = 255)
    private String email;

    @Column(name = "password", length = 255)
    private String password;

    @Column(name = "username", length = 20) // 소셜 로그인 최초 가입 시 온보딩 전까지 null 허용
    private String username;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 20)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Column(name = "provider", length = 20)
    private SocialProvider provider;

    @Column(name = "provider_id")
    private String providerId;

    @Column(name = "profile_image_url", columnDefinition = "TEXT")
    private String profileImageUrl;

    @Column(name = "bank_name", length = 50)
    private String bankName;

    @Column(name = "account_number", length = 50)
    private String accountNumber;

    @Column(name = "is_onboarded", nullable = false)
    private boolean isOnboarded = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    public enum Role {
        ROLE_ADMIN,
        ROLE_USER
    }

    public enum SocialProvider {
        LOCAL, KAKAO, NAVER, GOOGLE;

        public static SocialProvider from(String provider) {
            if (provider == null) return LOCAL;
            try {
                return SocialProvider.valueOf(provider.toUpperCase());
            } catch (IllegalArgumentException e) {
                return LOCAL;
            }
        }
    }

    @Builder
    public User(String email, String password, String username, Role role, SocialProvider provider, String providerId, String profileImageUrl, String bankName, String accountNumber) {
        this.email = email;
        this.password = password;
        this.username = username;
        this.role = role != null ? role : Role.ROLE_USER;
        this.provider = provider != null ? provider : SocialProvider.LOCAL;
        this.providerId = providerId;
        this.profileImageUrl = profileImageUrl;
        this.bankName = bankName;
        this.accountNumber = accountNumber;
    }

    public void updateUsername(String username) {
        this.username = username;
        this.updatedAt = LocalDateTime.now();
    }

    public void updateProfileImage(String profileImageUrl) {
        this.profileImageUrl = profileImageUrl;
        this.updatedAt = LocalDateTime.now();
    }

    public void updatePassword(String password) {
        this.password = password;
        this.updatedAt = LocalDateTime.now();
    }

    public void updateSocialInfo(SocialProvider provider, String providerId) {
        this.provider = provider;
        this.providerId = providerId;
        this.updatedAt = LocalDateTime.now();
    }

    public void updateAccountInfo(String bankName, String accountNumber) {
        this.bankName = bankName;
        this.accountNumber = accountNumber;
        this.updatedAt = LocalDateTime.now();
    }

    public void completeOnboarding() {
        this.isOnboarded = true;
        this.updatedAt = LocalDateTime.now();
    }
}