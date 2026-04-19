package com.romo.user.controller;

import org.springframework.web.bind.annotation.RestController;

import com.romo.user.dto.UserResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.RequestBody;
import com.romo.common.dto.ApiResponse;
import com.romo.user.dto.UserUpdateRequest;
import com.romo.user.dto.UserUpdateProfileImageRequest;
import com.romo.user.dto.PasswordChangeRequest;

/**
 * 유저 정보 관리 컨트롤러
 * 인증된 회원 전용 API 제공
 */
@Tag(name = "User", description = "유저 정보 관리 API")
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    @Operation(summary = "내 정보 조회", description = "유저 프로필 정보 조회")
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserResponse>> getMyInfo(
            Authentication authentication) {
        return null;
    }

    @Operation(summary = "닉네임 수정", description = "유저 닉네임 수정")
    @PatchMapping("/nickname")
    public ResponseEntity<ApiResponse<Void>> updateNickname(
            Authentication authentication,
            @RequestBody UserUpdateRequest request) {
        return null;
    }

    @Operation(summary = "프로필 이미지 수정", description = "유저 프로필 이미지 수정")
    @PatchMapping("/profile-image")
    public ResponseEntity<ApiResponse<Void>> updateProfileImage(
            Authentication authentication,
            @RequestBody UserUpdateProfileImageRequest request) {
        return null;
    }

    @Operation(summary = "비밀번호 변경", description = "유저 비밀번호 변경")
    @PatchMapping("/password")
    public ResponseEntity<ApiResponse<Void>> updatePassword(
            Authentication authentication,
            @RequestBody PasswordChangeRequest request) {
        return null;
    }

    @Operation(summary = "회원 탈퇴", description = "유저 회원 탈퇴")
    @DeleteMapping("/me")
    public ResponseEntity<ApiResponse<Void>> deleteUser(
            Authentication authentication) {
        return null;
    }

}