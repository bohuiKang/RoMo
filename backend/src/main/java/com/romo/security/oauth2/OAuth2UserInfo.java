package com.romo.security.oauth2;

import java.util.Map;

/**
 * 각 소셜 서비스(구글, 카카오 등)로부터 받은 유저 정보에서 공통된 데이터를 뽑아내기 위한 추상 클래스
 */
public abstract class OAuth2UserInfo {
    protected Map<String, Object> attributes;

    public OAuth2UserInfo(Map<String, Object> attributes) {
        this.attributes = attributes;
    }

    public Map<String, Object> getAttributes() {
        return attributes;
    }

    // 소셜 서비스의 고유 ID (sub, id 등)
    public abstract String getId();

    // 사용자의 이메일
    public abstract String getEmail();

    // 사용자의 이름
    public String getUsername() {
        return null;
    }

    // 사용자의 프로필 이미지 URL
    public String getProfileImageUrl() {
        return null;
    }
}
