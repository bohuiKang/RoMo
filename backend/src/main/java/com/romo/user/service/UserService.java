package com.romo.user.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import com.romo.common.util.AesEncryptor;

/**
 * 유저 정보 관리 비즈니스 로직 서비스 (프로필 수정, 회원 탈퇴 등)
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {
    
    private final UserRepository userRepository;
    private final ProfileImageService profileImageService;
    private final PasswordEncoder passwordEncoder;
    private final AesEncryptor aesEncryptor;

    /**
     * [이메일로 유저 조회]
     */
    public User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("사용자 정보를 찾을 수 없습니다."));
    }

    /**
     * [내 정보 조회]
     */
    public User getUserInfo(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자 정보를 찾을 수 없습니다."));
    }

    /**
     * [닉네임 수정]
     */
    @Transactional
    public User updateUsername(Long userId, String username) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자 정보를 찾을 수 없습니다."));
        
        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException("닉네임을 입력해주세요.");
        }
        
        user.updateUsername(username);
        log.info("[유저 정보 수정] 닉네임 변경 완료: {} -> {}", user.getId(), username);
        return user;
    }

    /**
     * [프로필 이미지 수정]
     */
    @Transactional
    public User updateProfileImage(Long userId, String profileImageUrl) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자 정보를 찾을 수 없습니다."));
        
        String oldImageUrl = user.getProfileImageUrl();
        String newKey = profileImageService.extractKey(profileImageUrl);
        if (oldImageUrl != null && !oldImageUrl.equals(newKey)) {
            profileImageService.deleteImageFromS3(oldImageUrl);
        }

        user.updateProfileImage(newKey);
        log.info("[유저 정보 수정] 프로필 이미지 변경 완료: {} -> {}", user.getId(), newKey);
        return user;
    }

    /**
     * [계좌 정보 수정]
     */
    @Transactional
    public User updateAccountInfo(Long userId, String bankName, String accountNumber) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자 정보를 찾을 수 없습니다."));
        
        String encryptedAccount = resolveEncryptedAccount(user, accountNumber);
        user.updateAccountInfo(bankName, encryptedAccount);
        log.info("[유저 정보 수정] 계좌 정보 변경 완료: {} (은행: {})", user.getId(), bankName);
        return user;
    }

    /**
     * [비밀번호 변경]
     */
    @Transactional
    public User updatePassword(Long userId, String currentPassword, String newPassword) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자 정보를 찾을 수 없습니다."));
        // 현재 비밀번호가 저장된 해시와 일치하지 않으면 400 응답으로 사용자에게 명확히 안내한다.
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new IllegalArgumentException("기존 비밀번호가 일치하지 않아 비밀번호 변경에 실패했습니다.");
        }
        // 검증을 통과한 새 비밀번호는 반드시 암호화해서 저장한다.
        user.updatePassword(passwordEncoder.encode(newPassword));
        log.info("[유저 정보 수정] 비밀번호 변경 완료: {}", user.getId());
        // 토큰 회전에 사용할 사용자 정보를 컨트롤러로 돌려준다.
        return user;
    }

    /**
     * [회원 강제 탈퇴 / 회원 탈퇴]
     */
    @Transactional
    public void withdraw(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자 정보를 찾을 수 없습니다."));

        userRepository.delete(user);
        log.info("[유저 삭제] 탈퇴 처리 완료 (ID): {}", userId);
    }

    /**
     * [유저 목록 조회]
     */
    public Page<User> getUserList(String keyword, Pageable pageable) {
        if (keyword == null || keyword.isBlank()) {
            return userRepository.findAll(pageable);
        }
        return userRepository.findByUsernameContainingIgnoreCaseOrEmailContainingIgnoreCase(keyword, keyword, pageable);
    }

    /**
     * [온보딩 완료 처리]
     */
    @Transactional
    public User onboardUser(Long userId, com.romo.user.dto.UserUpdateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자 정보를 찾을 수 없습니다."));

        if (request.getUsername() != null && !request.getUsername().isBlank()) {
            user.updateUsername(request.getUsername());
        }
        
        // 온보딩 과정에서 이미지가 변경되었다면 기존 S3 이미지 삭제
        String oldImageUrl = user.getProfileImageUrl();
        String newKey = profileImageService.extractKey(request.getProfileImageUrl());
        if (oldImageUrl != null && !oldImageUrl.equals(newKey)) {
            profileImageService.deleteImageFromS3(oldImageUrl);
        }
        
        user.updateProfileImage(newKey);

        // 은행 정보 유효성 검증: 둘 다 있거나, 둘 다 없어야 함
        String bankName = request.getBankName();
        String accountNumber = request.getAccountNumber();
        boolean hasBank = bankName != null && !bankName.isBlank();
        boolean hasAccount = accountNumber != null && !accountNumber.isBlank();

        if (!hasAccount && hasBank && user.getAccountNumber() != null) {
            user.updateAccountInfo(bankName, user.getAccountNumber());
            user.completeOnboarding();
            log.info("[onboarding] account info preserved: userId={}", userId);
            return user;
        }

        if (hasBank != hasAccount) {
            throw new IllegalArgumentException("은행명과 계좌번호는 둘 다 입력하거나 둘 다 비워두어야 합니다.");
        }

        String encryptedAccount = resolveEncryptedAccount(user, accountNumber);
        user.updateAccountInfo(bankName, encryptedAccount);
        user.completeOnboarding();

        log.info("[온보딩 완료] 유저 ID: {}", userId);
        return user;
    }

    private String resolveEncryptedAccount(User user, String accountNumber) {
        if (accountNumber != null && accountNumber.contains("*") && user.getAccountNumber() != null) {
            return user.getAccountNumber();
        }
        return aesEncryptor.encrypt(accountNumber);
    }

}
