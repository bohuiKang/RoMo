package com.romo.member.controller;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.member.dto.InviteLinkResponse;
import com.romo.member.dto.InvitePreviewResponse;
import com.romo.member.dto.JoinPlanRequest;
import com.romo.member.dto.MemberResponse;
import com.romo.member.dto.TempMemberCreateRequest;
import com.romo.member.dto.TempMemberUpdateRequest;
import com.romo.member.dto.TransferOwnerRequest;
import com.romo.member.dto.InvitePlanOverviewResponse;
import com.romo.member.service.MemberService;
import com.romo.member.service.InviteOverviewQueryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "Member", description = "플랜 멤버 관리 API")
@RestController
@RequestMapping("/api/plans")
@RequiredArgsConstructor
public class MemberController {

    private final MemberService memberService;
    private final InviteOverviewQueryService inviteOverviewQueryService;
    private final SecurityUtil securityUtil;
    private final AuthSessionValidator authSessionValidator;

    private Long getUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.UNAUTHORIZED);
        }
        return userId;
    }

    private void requireActiveSession(HttpServletRequest request, HttpServletResponse response) {
        // 멤버 권한/초대/소유권 관련 화면과 액션은 accessToken만 남은 만료 세션에서 처리하지 않는다.
        authSessionValidator.requireActiveRefreshSession(request, response);
    }

    @Operation(
            summary = "멤버 목록 조회",
            description = "플랜의 활성 멤버 목록을 조회합니다. 응답에는 REAL 멤버와 TEMP 멤버가 함께 포함됩니다. " +
                    "memberType 필드로 REAL/TEMP를 구분할 수 있으며, " +
                    "TEMP 멤버는 username 필드에 displayName이 노출되고 userId는 null입니다."
    )
    @GetMapping("/{planId}/members")
    public ResponseEntity<ApiResponse<List<MemberResponse>>> getMembers(
            Authentication authentication,
            @PathVariable Long planId,
            @RequestParam(required = false) String inviteToken,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        if (inviteToken != null && !inviteToken.isBlank()) {
            List<MemberResponse> response = memberService.getMembersByInviteToken(planId, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "멤버 목록 조회가 완료되었습니다.", response));
        }

        Long userId = getUserId(authentication);
        // 멤버 권한 설정 화면 진입 시 만료된 refresh 세션이면 멤버 정보를 보여주지 않는다.
        requireActiveSession(httpRequest, httpResponse);
        List<MemberResponse> response = memberService.getMembers(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "멤버 목록 조회 완료", response));
    }

    @Operation(
            summary = "초대 링크 조회 완료",
            description = "초대 토큰으로 플랜 기본 정보와 멤버 목록, 선택 가능한 TEMP 멤버 목록을 조회합니다."
    )
    @GetMapping("/invites/{inviteToken}")
    public ResponseEntity<ApiResponse<InvitePreviewResponse>> getInvitePreview(
            Authentication authentication,
            @PathVariable String inviteToken) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        InvitePreviewResponse response = memberService.getInvitePreview(inviteToken, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "초대 링크 조회 완료", response));
    }

    @Operation(
            summary = "플랜 맛보기 (Overview)",
            description = "비회원/비로그인 사용자가 초대 링크를 통해 플랜의 통계와 지출 목록을 미리 확인할 수 있습니다. " +
                    "ID 등 식별 정보와 민감 데이터는 응답에서 제외됩니다."
    )
    @GetMapping("/invites/{inviteToken}/overview")
    public ResponseEntity<ApiResponse<InvitePlanOverviewResponse>> getInvitePlanOverview(
            @PathVariable String inviteToken) {

        InvitePlanOverviewResponse response = inviteOverviewQueryService.getInvitePlanOverview(inviteToken);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 맛보기 조회 완료", response));
    }

    @PostMapping("/{planId}/invite-link")
    public ResponseEntity<ApiResponse<InviteLinkResponse>> createInviteLink(
            Authentication authentication,
            @Parameter(description = "플랜 ID", example = "1")
            @PathVariable Long planId,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 초대 링크 생성은 외부 접근 권한을 여는 작업이므로 refresh 세션이 유효할 때만 허용한다.
        requireActiveSession(httpRequest, httpResponse);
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
            @PathVariable Long planId,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 초대 링크 재발급은 기존 링크를 무효화하는 권한 작업이라 만료 세션에서는 막는다.
        requireActiveSession(httpRequest, httpResponse);
        InviteLinkResponse response = memberService.reissueInviteLink(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "초대 링크 재발급 완료", response));
    }

    @Operation(
            summary = "초대 링크 참여",
            description = "유효한 초대 토큰을 사용하여 플랜에 멤버로 참여합니다. " +
                    "종료(CLOSED)된 플랜은 참여할 수 없으며, 소유자가 링크를 재발급한 경우 이전 링크는 더 이상 사용할 수 없습니다. " +
                    "tempMemberId(optional)를 함께 전달하면 해당 TEMP 멤버를 현재 실사용자로 수동 매칭하여 REAL로 전환합니다. " +
                    "tempMemberId를 생략하면 기존 join 정책대로 신규 REAL 멤버로 가입합니다."
    )
    @PostMapping("/join")
    public ResponseEntity<ApiResponse<MemberResponse>> joinPlan(
            Authentication authentication,
            @Valid @RequestBody JoinPlanRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 플랜 참여는 멤버 상태를 변경하므로 accessToken만 남은 만료 세션에서는 처리하지 않는다.
        requireActiveSession(httpRequest, httpResponse);
        MemberResponse response = memberService.joinPlan(userId, request.getInviteToken(), request.getTempMemberId());

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 참여 완료", response));
    }

    @Operation(summary = "owner 이전", description = "현재 owner가 활성 멤버에게 플랜 owner를 이전합니다.")
    @PatchMapping("/{planId}/owner")
    public ResponseEntity<ApiResponse<Void>> transferOwner(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody TransferOwnerRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // owner 이전은 플랜 최고 권한 변경이므로 refresh 세션까지 확인한다.
        requireActiveSession(httpRequest, httpResponse);
        memberService.transferOwner(userId, planId, request.getNewOwnerUserId());

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "owner 이전 완료"));
    }

    @Operation(summary = "플랜 나가기", description = "현재 사용자가 플랜에서 나갑니다.")
    @PatchMapping("/{planId}/leave")
    public ResponseEntity<ApiResponse<Void>> leavePlan(
            Authentication authentication,
            @PathVariable Long planId,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 플랜 나가기는 멤버 상태를 바꾸므로 만료된 refresh 세션에서는 실행하지 않는다.
        requireActiveSession(httpRequest, httpResponse);
        memberService.leavePlan(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 나가기 완료"));
    }

    @Operation(
            summary = "임시 멤버 추가",
            description = "플랜 소유자(owner)만 호출 가능합니다. " +
                    "displayName은 필수이며, 생성된 TEMP 멤버는 userId = null, memberType = TEMP, status = ACTIVE로 설정됩니다. " +
                    "이 memberId는 향후 지출/정산/예산 도메인에서 동일하게 참조됩니다."
    )
    @PostMapping("/{planId}/temp-members")
    public ResponseEntity<ApiResponse<MemberResponse>> createTempMember(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody TempMemberCreateRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 임시 멤버 추가는 정산 대상 구성을 바꾸므로 refresh 세션이 유효할 때만 허용한다.
        requireActiveSession(httpRequest, httpResponse);
        MemberResponse response = memberService.createTempMember(userId, planId, request);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.CREATED.value(), "임시 멤버 추가 완료", response));
    }

    @Operation(
            summary = "임시 멤버 수정",
            description = "플랜 소유자(owner)만 호출 가능합니다. " +
                    "TEMP 타입 멤버의 displayName(표시명)만 변경할 수 있으며, REAL 멤버를 대상으로 지정하면 NOT_TEMP_MEMBER 오류가 발생합니다."
    )
    @PatchMapping("/{planId}/temp-members/{memberId}")
    public ResponseEntity<ApiResponse<MemberResponse>> updateTempMember(
            Authentication authentication,
            @PathVariable Long planId,
            @PathVariable Long memberId,
            @Valid @RequestBody TempMemberUpdateRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 임시 멤버 수정도 정산 대상 정보 변경이므로 만료 세션에서는 막는다.
        requireActiveSession(httpRequest, httpResponse);
        MemberResponse response = memberService.updateTempMember(userId, planId, memberId, request);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "임시 멤버 수정 완료", response));
    }

    @Operation(
            summary = "임시 멤버 삭제",
            description = "플랜 소유자(owner)만 호출 가능합니다. " +
                    "지출/정산/예산 도메인과의 연결이 완료되기 전까지는 보수적으로 REMOVED(논리 삭제) 처리되며, " +
                    "사용 이력이 확실히 없다고 확인된 경우에만 물리 삭제됩니다. " +
                    "이미 REMOVED 상태인 멤버를 다시 요청하면 ALREADY_REMOVED(404) 오류가 발생합니다."
    )
    @DeleteMapping("/{planId}/temp-members/{memberId}")
    public ResponseEntity<ApiResponse<Void>> deleteTempMember(
            Authentication authentication,
            @PathVariable Long planId,
            @PathVariable Long memberId,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 임시 멤버 삭제는 정산 대상 제거라 refresh 세션이 끊긴 상태에서는 처리하지 않는다.
        requireActiveSession(httpRequest, httpResponse);
        memberService.deleteTempMember(userId, planId, memberId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "임시 멤버 제거 처리 완료"));
    }
}
