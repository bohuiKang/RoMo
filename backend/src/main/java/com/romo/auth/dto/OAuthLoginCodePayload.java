package com.romo.auth.dto;
 
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
 
import java.io.Serializable;
 
/**
 * Redis에 저장될 OAuth 로그인 코드 페이로드
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OAuthLoginCodePayload implements Serializable {
    private Long userId;
    private String email;
    private String role;
    private boolean needsOnboarding;
}
