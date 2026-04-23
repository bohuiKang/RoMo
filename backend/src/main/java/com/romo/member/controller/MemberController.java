package com.romo.member.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.member.dto.InviteLinkResponse;
import com.romo.member.dto.JoinPlanRequest;
import com.romo.member.dto.MemberResponse;
import com.romo.member.dto.TransferOwnerRequest;
import com.romo.member.service.MemberService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "Member", description = "플랜 멤버 관리 API")
@RestController
@RequestMapping("/api/plans")
@RequiredArgsConstructor
public class MemberController {

    private final MemberService memberService;
    private final SecurityUtil securityUtil;

    private Long getUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.USER_NOT_FOUND);
        }
        return userId;
    }

    @Operation(summary = "멤버 목록 조회", description = "플랜의 활성 멤버 목록을 조회합니다.")
    @GetMapping("/{planId}/members")
    public ResponseEntity<ApiResponse<List<MemberResponse>>> getMembers(
            Authentication authentication,
            @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        List<MemberResponse> response = memberService.getMembers(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "멤버 목록 조회 완료", response));
    }

    @Operation(summary = "초대 링크 생성/조회", description = "ACTIVE 멤버가 플랜 초대 링크를 생성하거나 기존 링크를 조회합니다.")
    @PostMapping("/{planId}/invite-link")
    public ResponseEntity<ApiResponse<InviteLinkResponse>> createInviteLink(
            Authentication authentication,
            @Parameter(description = "플랜 ID", example = "1")
            @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        InviteLinkResponse response = memberService.createInviteLink(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "초대 링크 생성 완료", response));
    }

    @Operation(
            summary = "초대 링크 재발급",
            description = "플랜 소유자(owner)가 현재의 초대 링크를 즉시 무효화하고 새로운 링크를 발급합니다. 일반 멤버가 호출할 경우 OWNER_REQUIRED 에러가 발생합니다."
    )
    @PostMapping("/{planId}/invite-link/reissue")
    public ResponseEntity<ApiResponse<InviteLinkResponse>> reissueInviteLink(
            Authentication authentication,
            @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        InviteLinkResponse response = memberService.reissueInviteLink(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "초대 링크 재발급 완료", response));
    }

    @Operation(
            summary = "초대 링크 참여",
            description = "유효한 초대 토큰을 사용하여 플랜에 멤버로 참여합니다. 종료(CLOSED)된 플랜은 참여할 수 없으며, 소유자가 링크를 재발급한 경우 이전 링크는 더 이상 사용할 수 없습니다."
    )
    @PostMapping("/join")
    public ResponseEntity<ApiResponse<MemberResponse>> joinPlan(
            Authentication authentication,
            @Valid @RequestBody JoinPlanRequest request) {

        Long userId = getUserId(authentication);
        MemberResponse response = memberService.joinPlan(userId, request.getInviteToken());

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 참여 완료", response));
    }

    @Operation(summary = "owner 이전", description = "현재 owner가 활성 멤버에게 플랜 owner를 이전합니다.")
    @PatchMapping("/{planId}/owner")
    public ResponseEntity<ApiResponse<Void>> transferOwner(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody TransferOwnerRequest request) {

        Long userId = getUserId(authentication);
        memberService.transferOwner(userId, planId, request.getNewOwnerUserId());

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "owner 이전 완료"));
    }

    @Operation(summary = "플랜 나가기", description = "현재 사용자가 플랜에서 나갑니다.")
    @PatchMapping("/{planId}/leave")
    public ResponseEntity<ApiResponse<Void>> leavePlan(
            Authentication authentication,
            @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        memberService.leavePlan(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 나가기 완료"));
    }
}
