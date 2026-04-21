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
     */
    @Operation(summary = "FAQ 상세 조회", description = "특정 FAQ의 상세 내용 조회")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<FaqResponse>> getFaqById(
            @PathVariable("id") Long id) {

        FaqResponse faq = faqService.getFaqById(id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", faq));
    }

    /**
     * [FAQ 작성]
     * 관리자 전용 FAQ 등록
     */
    @Operation(summary = "FAQ 작성", description = "새로운 FAQ 정보 등록")
    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping
    public ResponseEntity<ApiResponse<FaqResponse>> createFaq(
            @RequestBody FaqRequest request) {

        FaqResponse response = faqService.createFaq(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "등록 완료", response));
    }

    /**
     * [FAQ 수정]
     * 관리자 전용 FAQ 정보 수정
     */
    @Operation(summary = "FAQ 수정", description = "기존 FAQ 정보 수정")
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> updateFaq(
            @PathVariable("id") Long id,
            @RequestBody FaqRequest request) {

        faqService.updateFaq(id, request);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료"));
    }

    /**
     * [FAQ 삭제]
     * 관리자 전용 FAQ 데이터 삭제
     */
    @Operation(summary = "FAQ 삭제", description = "FAQ 데이터 완전 삭제")
    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteFaq(
            @PathVariable("id") Long id) {

        faqService.deleteFaq(id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "삭제 완료"));
    }

    /**
     * [FAQ 순서 변경]
     * 관리자 전용 FAQ 노출 순서 일괄 변경
     */
    @Operation(summary = "FAQ 순서 변경", description = "FAQ들의 노출 순서 일괄 변경")
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/order")
    public ResponseEntity<ApiResponse<Void>> updateFaqOrder(
            @RequestBody List<FaqRequest> requests) {

        faqService.updateFaqOrder(requests);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "변경 완료"));
    }
}
