package com.romo.user.controller;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.romo.user.service.ProfileImageService;
import com.romo.user.dto.UserResponse;
import com.romo.user.service.UserService;
import com.romo.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.Authentication;
import com.romo.common.dto.ApiResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.user.dto.UserUpdateRequest;
import com.romo.user.dto.UserUpdateProfileImageRequest;
import com.romo.user.dto.PasswordChangeRequest;
import com.romo.auth.dto.AuthTokenResult;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import com.romo.auth.service.AuthService;
import com.romo.security.jwt.JwtProvider;

/**
 * 유저 정보 관리 컨트롤러
 * 인증 회원 전용 API
 */
@Tag(name = "User", description = "유저 정보 관리 API")
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final ProfileImageService profileImageService;
    private final SecurityUtil securityUtil;
    private final AuthService authService;
    private final JwtProvider jwtProvider;

    /**
     * [내 정보 조회]
     * 사용자 프로필 데이터 조회
     * @param authentication 인증 객체
     */
    @Operation(summary = "내 정보 조회", description = "로그인 유저 프로필 조회")
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserResponse>> getMyInfo(
            Authentication authentication) {

        // SecurityUtil을 사용하여 현재 로그인한 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new com.romo.common.exception.CustomException(com.romo.common.exception.ErrorCode.UNAUTHORIZED);
        }

        // 유저 정보 조회
        User user = userService.getUserInfo(userId);

        String profileImageUrl = profileImageService.getPresignedUrl(user.getProfileImageUrl());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", UserResponse.from(user, profileImageUrl)));
    }

    /**
     * [닉네임 수정]
     * 사용자 닉네임(username) 변경
     * @param authentication 인증 객체
     * @param request 닉네임 수정 요청 데이터
     */
    @Operation(summary = "닉네임 수정", description = "유저 닉네임 변경")
    @PatchMapping("/username")
    public ResponseEntity<ApiResponse<UserResponse>> updateUsername(
            Authentication authentication
          , @RequestBody UserUpdateRequest request) {

        // 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 닉네임 변경
        User user = userService.updateUsername(userId, request.getUsername());

        String profileImageUrl = profileImageService.getPresignedUrl(user.getProfileImageUrl());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료", UserResponse.from(user, profileImageUrl)));
    }

    /**
     * [프로필 이미지 수정]
     * 사용자 프로필 사진 URL 변경
     * @param authentication 인증 객체
     * @param request 이미지 URL 수정 요청 데이터
     */
    @Operation(summary = "프로필 이미지 수정", description = "유저 프로필 이미지 변경")
    @PatchMapping("/profile-image")
    public ResponseEntity<ApiResponse<UserResponse>> updateProfileImage(
            Authentication authentication
          , @RequestBody UserUpdateProfileImageRequest request) {

        // 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 프로필 이미지 변경
        User user = userService.updateProfileImage(userId, request.getProfileImageUrl());

        String profileImageUrl = profileImageService.getPresignedUrl(user.getProfileImageUrl());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료", UserResponse.from(user, profileImageUrl)));
    }

    /**
     * [계좌 정보 수정]
     * 사용자 정산용 계좌 정보 변경
     * @param authentication 인증 객체
     * @param request 계좌 수정 요청 데이터 (username 필드는 무시됨)
     */
    @Operation(summary = "계좌 정보 수정", description = "유저 계좌 정보 변경")
    @PatchMapping("/account")
    public ResponseEntity<ApiResponse<UserResponse>> updateAccount(
            Authentication authentication
          , @RequestBody UserUpdateRequest request) {

        // 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 계좌 정보 변경
        User user = userService.updateAccountInfo(userId, request.getBankName(), request.getAccountNumber());

        String profileImageUrl = profileImageService.getPresignedUrl(user.getProfileImageUrl());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료", UserResponse.from(user, profileImageUrl)));
    }

    /**
     * [비밀번호 변경]
     * 현재 비밀번호 확인 후 새 비밀번호 설정
     * @param authentication 인증 객체
     * @param request 비밀번호 변경 요청 데이터
     */
    @Operation(summary = "비밀번호 변경", description = "유저 비밀번호 변경")
    @PatchMapping("/password")
    public ResponseEntity<ApiResponse<Void>> updatePassword(
            Authentication authentication
          // DTO의 비밀번호 길이/패턴 검증이 서버에서도 실행되도록 @Valid를 붙인다.
          , @Valid @RequestBody PasswordChangeRequest request
          , HttpServletResponse response) {

        // 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 비밀번호 변경
        // 비밀번호 변경 성공 시 새 토큰을 내려줘 현재 기기는 로그인 상태를 유지한다.
        User user = userService.updatePassword(userId, request.getCurrentPassword(), request.getNewPassword());
        // Redis refreshToken을 교체하고 새 accessToken/refreshToken을 발급한다.
        AuthTokenResult tokenResult = authService.rotateTokens(user);
        jwtProvider.setRefreshTokenCookie(response, tokenResult.getRefreshToken());
        jwtProvider.setAccessTokenCookie(response, tokenResult.getAccessToken());

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "변경 완료"));
    }

    /**
     * [회원 탈퇴]
     * 계정 정보 삭제
     * @param authentication 인증 객체
     */
    @Operation(summary = "회원 탈퇴", description = "계정 탈퇴 처리")
    @DeleteMapping("/me")
    public ResponseEntity<ApiResponse<Void>> deleteUser(
            Authentication authentication, HttpServletResponse response) {

        // 1. 사용자 ID 조회 및 인증 검증
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new com.romo.common.exception.CustomException(com.romo.common.exception.ErrorCode.UNAUTHORIZED);
        }

        // 2. 현재 유저 정보로 Redis Refresh Token 삭제
        authService.logout(authentication.getName());

        // 3. DB 탈퇴 처리
        userService.withdraw(userId);

        // 4. 브라우저 인증 쿠키 삭제
        jwtProvider.clearRefreshTokenCookie(response);
        jwtProvider.clearAccessTokenCookie(response);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "탈퇴 완료"));
    }
    /**
     * [온보딩 완료 처리]
     * 초기 프로필 설정 완료
     */
    @Operation(summary = "온보딩 완료", description = "초기 프로필 및 계좌 설정 완료")
    @PostMapping("/onboarding")
    public ResponseEntity<ApiResponse<UserResponse>> onboardUser(
            Authentication authentication
          , @RequestBody UserUpdateRequest request) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        User user = userService.onboardUser(userId, request);

        String profileImageUrl = profileImageService.getPresignedUrl(user.getProfileImageUrl());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "온보딩이 완료되었습니다.", UserResponse.from(user, profileImageUrl)));
    }

    /**
     * [프로필 이미지 파일 업로드]
     * 파일을 S3에 업로드하고 URL을 반환
     */
    @Operation(summary = "프로필 이미지 업로드", description = "S3에 프로필 이미지를 업로드하고 URL을 반환")
    @PostMapping("/profile-image/upload")
    public ResponseEntity<ApiResponse<String>> uploadProfileImage(
            Authentication authentication,
            @RequestPart("file") MultipartFile file) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        String imageUrl = profileImageService.uploadProfileImage(userId, file);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "업로드 완료", imageUrl));
    }
}
