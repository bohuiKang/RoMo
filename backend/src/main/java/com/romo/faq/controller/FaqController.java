package com.romo.faq.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.faq.dto.FaqRequest;
import com.romo.faq.dto.FaqResponse;
import com.romo.faq.service.FaqService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * FAQ 정보 관리 컨트롤러
 * 조회는 퍼블릭, 관리는 어드민 전용
 */
@Tag(name = "FAQ", description = "FAQ 정보 관리 API")
@RestController
@RequestMapping("/api/faq")
@RequiredArgsConstructor
public class FaqController {

    private final FaqService faqService;

    /**
     * [FAQ 목록 조회]
     * 전체 또는 카테고리별 데이터 조회
     * @param category 조회할 카테고리 (선택 사항)
     * @return FAQ 응답 리스트
     */
    @Operation(summary = "FAQ 목록 조회", description = "카테고리 필터링이 포함된 FAQ 목록 조회")
    @GetMapping
    public ResponseEntity<ApiResponse<List<FaqResponse>>> getFaqs(
            @RequestParam(value = "category", required = false) String category) {

        List<FaqResponse> faqs = faqService.getFaqs(category);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", faqs));
    }

    /**
     * [FAQ 상세 조회]
     * 특정 FAQ 데이터 조회
     * @param id FAQ 식별자
     * @return FAQ 상세 데이터
     */
    @Operation(summary = "FAQ 상세 조회", description = "특정 FAQ의 상세 내용 조회")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<FaqResponse>> getFaqById(
            @PathVariable("id") Long id) {

        FaqResponse faq = faqService.getFaqById(id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", faq));
    }

}
