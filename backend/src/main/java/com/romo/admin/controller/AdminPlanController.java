package com.romo.admin.controller;

import com.romo.admin.dto.AdminPlanSummaryResponse;
import com.romo.common.dto.ApiResponse;
import com.romo.common.dto.PageResponse;
import com.romo.plan.entity.Plan;
import com.romo.plan.repository.PlanRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import com.romo.plan.service.PlanThumbnailService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin Plans", description = "관리자 플랜 조회 API")
@RestController
@RequestMapping("/api/admin/plans")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminPlanController {

    private final PlanRepository planRepository;
    private final UserRepository userRepository;
    private final PlanThumbnailService planThumbnailService;

    @Operation(summary = "플랜 목록 조회", description = "관리자 화면에서 사용할 전체 플랜 목록을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<AdminPlanSummaryResponse>>> getPlans(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Plan> plans = StringUtils.hasText(keyword)
                ? planRepository.findByTitleContainingIgnoreCase(keyword.trim(), pageable)
                : planRepository.findAll(pageable);

        Set<Long> ownerIds = plans.getContent().stream()
                .map(Plan::getOwnerId)
                .collect(Collectors.toSet());

        Map<Long, String> ownerNames = userRepository.findAllById(ownerIds).stream()
                .collect(Collectors.toMap(User::getId, User::getUsername));

        Page<AdminPlanSummaryResponse> result = plans.map(plan ->
                AdminPlanSummaryResponse.of(
                    plan, 
                    ownerNames.get(plan.getOwnerId()), 
                    planThumbnailService.getPresignedUrl(plan.getThumbnail())
                )
        );

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "플랜 목록 조회 완료",
                PageResponse.of(
                        result.getContent(),
                        result.getTotalElements(),
                        result.getTotalPages(),
                        result.hasNext()
                )
        ));
    }

    @Operation(summary = "플랜 삭제", description = "관리자 권한으로 플랜을 삭제합니다.")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deletePlan(@PathVariable Long id) {
        planRepository.deleteById(id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 삭제 완료"));
    }
}
