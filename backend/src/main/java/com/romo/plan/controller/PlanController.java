package com.romo.plan.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.plan.dto.PlanCreateRequest;
import com.romo.plan.dto.PlanDetailResponse;
import com.romo.plan.dto.PlanSummaryResponse;
import com.romo.plan.dto.PlanUpdateRequest;
import com.romo.plan.dto.UnifiedPlanCreateRequest;
import com.romo.plan.service.PlanService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Tag(name = "Plan", description = "Plan API")
@RestController
@RequestMapping("/api/plans")
@RequiredArgsConstructor
public class PlanController {

    private final PlanService planService;
    private final SecurityUtil securityUtil;

    private Long getUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.USER_NOT_FOUND);
        }
        return userId;
    }

    @Deprecated
    @Operation(summary = "Create plan (legacy)", description = "Creates a plan with the legacy request format.", deprecated = true)
    @PostMapping("/simple")
    public ResponseEntity<ApiResponse<PlanDetailResponse>> createPlan(
            Authentication authentication
          , @Valid @RequestBody PlanCreateRequest request) {

        Long userId = getUserId(authentication);
        PlanDetailResponse response = planService.createPlan(userId, request);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "Plan created.", response));
    }

    @Operation(summary = "Create plan", description = "Creates a plan with members and budget in one request.")
    @PostMapping
    public ResponseEntity<ApiResponse<PlanDetailResponse>> createUnifiedPlan(
            Authentication authentication
          , @Valid @RequestBody UnifiedPlanCreateRequest request) {

        Long userId = getUserId(authentication);
        PlanDetailResponse response = planService.createUnifiedPlan(userId, request);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "Plan created.", response));
    }

    @Operation(summary = "Get my plans", description = "Returns the plan list owned by the current user.")
    @GetMapping
    public ResponseEntity<ApiResponse<List<PlanSummaryResponse>>> getMyPlans(Authentication authentication) {
        Long userId = getUserId(authentication);
        List<PlanSummaryResponse> response = planService.getMyPlans(userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Plan list fetched.", response));
    }

    @Operation(summary = "Get plan detail", description = "Returns the detail of a plan owned by the current user.")
    @GetMapping("/{planId}")
    public ResponseEntity<ApiResponse<PlanDetailResponse>> getPlanDetail(
            Authentication authentication
          , @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        PlanDetailResponse response = planService.getPlanDetail(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Plan detail fetched.", response));
    }

    @Operation(summary = "Upload plan thumbnail", description = "Uploads a plan thumbnail to S3 and returns its URL.")
    @PostMapping(value = "/{planId}/thumbnail/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<String>> uploadPlanThumbnail(
            Authentication authentication
          , @PathVariable Long planId
          , @RequestPart("file") MultipartFile file) {

        Long userId = getUserId(authentication);
        String thumbnailUrl = planService.uploadPlanThumbnail(userId, planId, file);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Plan thumbnail uploaded.", thumbnailUrl));
    }

    @Operation(summary = "Update plan", description = "Updates a plan owned by the current user.")
    @PutMapping("/{planId}")
    public ResponseEntity<ApiResponse<Void>> updatePlan(
            Authentication authentication
          , @PathVariable Long planId
          , @Valid @RequestBody PlanUpdateRequest request) {

        Long userId = getUserId(authentication);
        planService.updatePlan(userId, planId, request);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Plan updated."));
    }

    @Operation(summary = "Delete plan", description = "Deletes a plan owned by the current user.")
    @DeleteMapping("/{planId}")
    public ResponseEntity<ApiResponse<Void>> deletePlan(
            Authentication authentication
          , @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        planService.deletePlan(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Plan deleted."));
    }
}
