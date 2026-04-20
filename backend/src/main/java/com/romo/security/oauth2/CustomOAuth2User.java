package com.romo.security.oauth2;

import com.romo.user.entity.User;
import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.user.OAuth2User;

import java.util.Collection;
import java.util.Collections;
import java.util.Map;

/**
 * 시큐리티의 OAuth2User를 구현하며, 우리 시스템의 User 엔티티를 내부에 포함
 * 이를 통해 인증 객체(Authentication)에서 우리 시스템의 도메인 유저를 바로 꺼내 사용 가능
 */
@Getter
public class CustomOAuth2User implements OAuth2User {

    private final User user;
    private final Map<String, Object> attributes;
    private final boolean needsOnboarding;

    public CustomOAuth2User(User user, Map<String, Object> attributes, boolean needsOnboarding) {
        this.user = user;
        this.attributes = attributes;
        this.needsOnboarding = needsOnboarding;
    }

    @Override
    public Map<String, Object> getAttributes() {
        return attributes;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return Collections.singletonList(new SimpleGrantedAuthority(user.getRole().name()));
    }

    @Override
    public String getName() {
        return String.valueOf(user.getId());
    }
}
