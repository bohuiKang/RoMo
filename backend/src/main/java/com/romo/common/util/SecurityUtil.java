package com.romo.common.util;

import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SecurityUtil {

    private final UserRepository userRepository;

    /**
     * [현재 로그인한 사용자의 ID를 반환]
     * 로그인하지 않았거나 비회원일 경우 null 반환
     */
    public Long getCurrentUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || "anonymousUser".equals(authentication.getPrincipal())) {
            return null;
        }
        String email = authentication.getName();
        return userRepository.findByEmail(email)
                .map(User::getId)
                .orElse(null);
    }

    /**
     * [본인 확인 로직]
     * 현재 로그인한 사용자가 리소스의 소유자인지 확인
     * @param authentication 인증 객체
     * @param ownerId 리소스 소유자의 ID
     */
    public void checkOwnership(Authentication authentication, Long ownerId) {
        Long currentUserId = getCurrentUserId(authentication);
        if (currentUserId == null || !currentUserId.equals(ownerId)) {
            throw new AccessDeniedException("해당 리소스에 대한 권한이 없습니다.");
        }
    }

    /**
     * [관리자 여부 확인]
     */
    public boolean isAdmin(Authentication authentication) {
        if (authentication == null) return false;
        return authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
    }
}
