package com.romo.admin.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.faq.dto.FaqResponse;
import com.romo.faq.service.FaqService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 관리자 전용 FAQ 관리 컨트롤러
 */
@Tag(name = "Admin FAQ", description = "관리자 FAQ 관리 API")
@RestController
@RequestMapping("/api/admin/faq")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminFaqController {

    private final FaqService faqService;

    @Operation(summary = "전체 FAQ 목록 조회(Admin)", description = "비활성화된 FAQ를 포함, 모든 FAQ 목록 조회")
    @GetMapping
    public ResponseEntity<ApiResponse<List<FaqResponse>>> getAllFaqs() {
        List<FaqResponse> response = faqService.getAllFaqsForAdmin();
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "전체 FAQ 조회 완료", response));
    }
}
