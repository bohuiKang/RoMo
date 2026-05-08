package com.romo.plan.controller;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.plan.dto.PlanCreateRequest;
import com.romo.plan.dto.PlanDetailResponse;
import com.romo.plan.dto.PlanPublicEditAllowedUpdateRequest;
import com.romo.plan.dto.PlanSummaryResponse;
import com.romo.plan.dto.PlanUpdateRequest;
import com.romo.plan.dto.UnifiedPlanCreateRequest;
import com.romo.plan.service.PlanService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Tag(name = "Plan", description = "플랜 관리 API")
@RestController
@RequestMapping("/api/plans")
@RequiredArgsConstructor
public class PlanController {

    private final PlanService planService;
    private final SecurityUtil securityUtil;
    private final AuthSessionValidator authSessionValidator;

    private Long getUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.UNAUTHORIZED);
        }
        return userId;
    }

    @Deprecated
    @Operation(summary = "플랜 생성 (레거시)", description = "기존 요청 형식으로 플랜을 생성합니다.", deprecated = true)
    @PostMapping("/simple")
    public ResponseEntity<ApiResponse<PlanDetailResponse>> createPlan(
            Authentication authentication
          , @Valid @RequestBody PlanCreateRequest request
          , HttpServletRequest httpRequest
          , HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // accessToken만 살아 있고 Redis refresh 세션이 끊긴 상태에서 새 플랜이 생성되지 않도록 막는다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        PlanDetailResponse response = planService.createPlan(userId, request);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "플랜이 생성되었습니다.", response));
    }

    @Operation(summary = "플랜 생성", description = "플랜, 멤버, 예산 정보를 한 번에 생성합니다.")
    @PostMapping
    public ResponseEntity<ApiResponse<PlanDetailResponse>> createUnifiedPlan(
            Authentication authentication
          , @Valid @RequestBody UnifiedPlanCreateRequest request
          , HttpServletRequest httpRequest
          , HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 통합 플랜 생성은 멤버/예산까지 함께 만들 수 있으므로 refresh 세션이 유효할 때만 허용한다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        PlanDetailResponse response = planService.createUnifiedPlan(userId, request);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "플랜이 생성되었습니다.", response));
    }

    @Operation(summary = "내 플랜 목록 조회", description = "현재 사용자가 소유한 플랜 목록을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<List<PlanSummaryResponse>>> getMyPlans(Authentication authentication) {
        Long userId = getUserId(authentication);
        List<PlanSummaryResponse> response = planService.getMyPlans(userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 목록을 조회했습니다.", response));
    }

    @Operation(summary = "플랜 상세 조회", description = "소유자 또는 참여 중인 멤버가 플랜 상세 정보를 조회합니다.")
    @GetMapping("/{planId}")
    public ResponseEntity<ApiResponse<PlanDetailResponse>> getPlanDetail(
            Authentication authentication
          , @PathVariable Long planId
          , @RequestParam(required = false) String inviteToken) {

        if (inviteToken != null && !inviteToken.isBlank()) {
            PlanDetailResponse response = planService.getPlanDetailByInviteToken(planId, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 정보를 조회했습니다.", response));
        }

        Long userId = getUserId(authentication);
        PlanDetailResponse response = planService.getPlanDetail(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 상세 정보를 조회했습니다.", response));
    }

    @Operation(summary = "초대 코드로 플랜 상세 조회", description = "초대 코드를 통해 플랜의 기본 정보를 조회합니다.")
    @GetMapping("/invite/{inviteToken}")
    public ResponseEntity<ApiResponse<PlanDetailResponse>> getPlanDetailByInviteToken(@PathVariable String inviteToken) {
        PlanDetailResponse response = planService.getPlanDetailByInviteToken(inviteToken);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "초대 코드로 플랜 정보를 조회했습니다.", response));
    }

    @Operation(summary = "플랜 썸네일 업로드", description = "플랜 썸네일 이미지를 S3에 업로드하고 URL을 반환합니다.")
    @PostMapping("/{planId}/thumbnail")
    public ResponseEntity<ApiResponse<String>> uploadPlanThumbnail(
            Authentication authentication,
            @PathVariable Long planId,
            @RequestParam("file") MultipartFile file,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 파일 업로드는 저장소에 부작용이 생기므로 만료된 refresh 세션에서는 실행하지 않는다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        String thumbnailUrl = planService.uploadPlanThumbnail(userId, planId, file);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 썸네일을 업로드했습니다.", thumbnailUrl));
    }

    @Operation(summary = "플랜 수정", description = "현재 사용자가 소유한 플랜 정보를 수정합니다.")
    @PutMapping("/{planId}")
    public ResponseEntity<ApiResponse<Void>> updatePlan(
            Authentication authentication
          , @PathVariable Long planId
          , @Valid @RequestBody PlanUpdateRequest request
          , HttpServletRequest httpRequest
          , HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 플랜 수정은 주요 데이터 변경이므로 accessToken 단독 인증이 아니라 refresh 세션까지 확인한다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        planService.updatePlan(userId, planId, request);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜이 수정되었습니다."));
    }

    @Operation(summary = "링크 접근 권한 수정", description = "플랜의 링크 접근/참여 허용 여부만 수정합니다.")
    @PatchMapping("/{planId}/public-edit-allowed")
    public ResponseEntity<ApiResponse<Void>> updatePublicEditAllowed(
            Authentication authentication
          , @PathVariable Long planId
          , @Valid @RequestBody PlanPublicEditAllowedUpdateRequest request
          , HttpServletRequest httpRequest
          , HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 링크 접근/편집 권한 변경은 권한 정책 변경이므로 refresh 세션이 끊긴 사용자는 막는다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        planService.updatePublicEditAllowed(userId, planId, request.getIsPublicEditAllowed());

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Plan public edit allowed updated."));
    }

    @Operation(summary = "플랜 삭제", description = "현재 사용자가 소유한 플랜을 삭제합니다.")
    @DeleteMapping("/{planId}")
    public ResponseEntity<ApiResponse<Void>> deletePlan(
            Authentication authentication
          , @PathVariable Long planId
          , HttpServletRequest httpRequest
          , HttpServletResponse httpResponse) {

        Long userId = getUserId(authentication);
        // 플랜 삭제는 되돌리기 어려운 변경이라 만료된 refresh 세션에서는 실행하지 않는다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        planService.deletePlan(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜이 삭제되었습니다."));
    }
}
