package com.romo.security.oauth2;

import java.util.Map;

/**
 * 제공자(google, kakao, naver)에 따라 적절한 OAuth2UserInfo 객체를 생성해주는 팩토리 클래스
 */
public class OAuth2UserInfoFactory {
    public static OAuth2UserInfo getOAuth2UserInfo(String registrationId, Map<String, Object> attributes) {
        if (registrationId.equalsIgnoreCase("google")) {
            return new GoogleOAuth2UserInfo(attributes);
        } else if (registrationId.equalsIgnoreCase("kakao")) {
            return new KakaoOAuth2UserInfo(attributes);
        } else if (registrationId.equalsIgnoreCase("naver")) {
            return new NaverOAuth2UserInfo(attributes);
        } else {
            throw new IllegalArgumentException("Unsupported Registration Id: " + registrationId);
        }
    }
}
