package com.romo.user.controller;

import org.springframework.web.bind.annotation.*;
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
    private final SecurityUtil securityUtil;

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

        // 유저 정보 조회
        User user = userService.getUserInfo(userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", UserResponse.from(user)));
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

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료", UserResponse.from(user)));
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

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료", UserResponse.from(user)));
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

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료", UserResponse.from(user)));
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
          , @RequestBody PasswordChangeRequest request) {

        // 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 비밀번호 변경
        userService.updatePassword(userId, request.getCurrentPassword(), request.getNewPassword());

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
            Authentication authentication) {

        // 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 회원 탈퇴
        userService.withdraw(userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "탈퇴 완료"));
    }
}