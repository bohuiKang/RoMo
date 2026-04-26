package com.romo.security.oauth2;

import com.romo.term.repository.TermRepository;
import com.romo.term.service.TermService;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import com.romo.term.entity.Term;

/**
 * 소셜 서비스(Resource Server)로부터 받은 유저 정보를 필터링 후 DB에 저장/업데이트
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;
    private final TermService termService;
    private final TermRepository termRepository;

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = super.loadUser(userRequest);

        try {
            return processOAuth2User(userRequest, oAuth2User);
        } catch (Exception ex) {
            log.error("OAuth2 authentication error: ", ex);
            throw new OAuth2AuthenticationException(ex.getMessage());
        }
    }

    private OAuth2User processOAuth2User(OAuth2UserRequest userRequest, OAuth2User oAuth2User) {
        String registrationId = userRequest.getClientRegistration().getRegistrationId();
        OAuth2UserInfo oAuth2UserInfo = OAuth2UserInfoFactory.getOAuth2UserInfo(registrationId,
                oAuth2User.getAttributes());

        if (oAuth2UserInfo.getEmail() == null || oAuth2UserInfo.getEmail().isEmpty()) {
            throw new OAuth2AuthenticationException("Email not found from OAuth2 provider");
        }

        // 1. providerId로 기존 소셜 연동 유저 확인
        User user = userRepository.findByProviderId(oAuth2UserInfo.getId()).orElse(null);
        boolean needsOnboarding = false;

        if (user == null) {
            // 2. providerId가 없으면 email로 기존 유저(일반 가입 등) 확인
            user = userRepository.findByEmail(oAuth2UserInfo.getEmail())
                    .map(existingUser -> {
                        // 기존 유저가 있으면 소셜 정보 통합
                        // provider가 null이면 LOCAL로 설정
                        existingUser.updateSocialInfo(User.SocialProvider.from(registrationId), oAuth2UserInfo.getId());
                        log.info("[소셜 통합] 기존 계정({})에 {} 연동 완료", oAuth2UserInfo.getEmail(), registrationId);
                        return userRepository.save(existingUser);
                    })
                    .orElse(null);

            if (user == null) {
                // 3. 둘 다 없으면 신규 가입
                user = registerNewUser(registrationId, oAuth2UserInfo);
                needsOnboarding = true;
            }
        }

        return new CustomOAuth2User(user, oAuth2User.getAttributes(), needsOnboarding);
    }

    /**
     * 신규 소셜 유저 등록
     */
    private User registerNewUser(String registrationId, OAuth2UserInfo oAuth2UserInfo) {
        String resolvedUsername = oAuth2UserInfo.getUsername();
        if (!StringUtils.hasText(resolvedUsername)) {
            resolvedUsername = oAuth2UserInfo.getEmail();
        }

        User user = User.builder()
                .email(oAuth2UserInfo.getEmail())
                .username(resolvedUsername)
                .provider(User.SocialProvider.from(registrationId))
                .providerId(oAuth2UserInfo.getId())
                .profileImageUrl(oAuth2UserInfo.getProfileImageUrl())
                .role(User.Role.ROLE_USER)
                .build();
        
        userRepository.save(user);

        // 신규 소셜 유저 약관 동의 내역 자동 저장 (모든 활성 약관 대상)
        List<Long> activeTermIds = termRepository.findByIsActiveTrue().stream()
                .map(Term::getId)
                .toList();

        if (!activeTermIds.isEmpty()) {
            termService.saveUserAgreements(user.getId(), activeTermIds);
        }

        log.info("[소셜 가입] 신규 {} 계정 등록 및 약관 동의 자동 완료: {}", registrationId, oAuth2UserInfo.getEmail());
        return user;
    }
}
