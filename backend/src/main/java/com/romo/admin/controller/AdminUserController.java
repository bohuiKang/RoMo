package com.romo.admin.controller;

import com.romo.admin.dto.AdminUserSummaryResponse;
import com.romo.common.dto.ApiResponse;
import com.romo.common.dto.PageResponse;
import com.romo.user.service.ProfileImageService;
import com.romo.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin Users", description = "관리자 유저 관리 API")
@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

    private final UserService userService;
    private final ProfileImageService profileImageService;

    @Operation(summary = "유저 목록 조회", description = "관리자 화면에서 사용할 전체 유저 목록을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<AdminUserSummaryResponse>>> getUsers(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<AdminUserSummaryResponse> result = userService.getUserList(keyword, pageable)
                .map(user -> AdminUserSummaryResponse.from(
                        user,
                        profileImageService.getPresignedUrl(user.getProfileImageUrl())
                ));

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "유저 목록 조회 완료",
                PageResponse.of(
                        result.getContent(),
                        result.getTotalElements(),
                        result.getTotalPages(),
                        result.hasNext()
                )
        ));
    }

    @Operation(summary = "유저 삭제", description = "관리자 권한으로 유저를 삭제합니다.")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteUser(@PathVariable Long id) {
        userService.withdraw(id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "유저 삭제 완료"));
    }
}
