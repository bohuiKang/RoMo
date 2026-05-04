package com.romo.security.listener;

import com.romo.user.entity.LoginLog;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import com.romo.user.service.LoginLogService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.security.authentication.event.AbstractAuthenticationFailureEvent;
import org.springframework.security.authentication.event.AuthenticationSuccessEvent;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDateTime;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class AuthenticationEventListener {

    private final LoginLogService loginLogService;
    private final UserRepository userRepository;

    @EventListener
    public void onSuccess(AuthenticationSuccessEvent event) {
        Authentication auth = event.getAuthentication();
        Object principal = auth.getPrincipal();
        
        String email = null;
        String loginType = "LOCAL";

        if (principal instanceof UserDetails) {
            email = ((UserDetails) principal).getUsername();
        } else if (principal instanceof OAuth2User) {
            Map<String, Object> attributes = ((OAuth2User) principal).getAttributes();
            email = (String) attributes.get("email");
            loginType = "SOCIAL";
        }

        if (email != null) {
            final String finalEmail = email;
            final String finalLoginType = loginType;
            userRepository.findByEmail(finalEmail).ifPresent(user -> {
                saveLoginLog(user.getId(), finalLoginType, true, null);
            });
        }
    }

    @EventListener
    public void onFailure(AbstractAuthenticationFailureEvent event) {
        String email = event.getAuthentication().getName();
        String reason = event.getException().getMessage();
        
        userRepository.findByEmail(email).ifPresentOrElse(
            user -> saveLoginLog(user.getId(), "LOCAL", false, reason),
            () -> saveLoginLog(null, "LOCAL", false, "Unknown User: " + reason)
        );
    }

    private void saveLoginLog(Long userId, String loginType, boolean success, String failReason) {
        HttpServletRequest request = ((ServletRequestAttributes) RequestContextHolder.currentRequestAttributes()).getRequest();
        
        LoginLog logEntry = LoginLog.builder()
                .userId(userId)
                .loginType(loginType)
                .ipAddress(getClientIp(request))
                .userAgent(request.getHeader("User-Agent"))
                .success(success)
                .failReason(failReason)
                .createdAt(java.time.LocalDateTime.now(java.time.ZoneId.of("Asia/Seoul")))
                .build();

        loginLogService.saveLog(logEntry);
    }

    private String getClientIp(HttpServletRequest request) {
        String ip = request.getHeader("X-Forwarded-For");
        if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
            ip = request.getHeader("Proxy-Client-IP");
        }
        if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
            ip = request.getHeader("WL-Proxy-Client-IP");
        }
        if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
            ip = request.getRemoteAddr();
        }
        return ip;
    }
}
