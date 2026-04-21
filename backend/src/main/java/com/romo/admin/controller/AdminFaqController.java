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
import org.springframework.web.bind.annotation.*;
import com.romo.faq.dto.FaqRequest;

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

    /**
     * [전체 FAQ 목록 조회(Admin)]
     * 비활성화된 FAQ를 포함하여 모든 FAQ 데이터 조회
     * @return 모든 FAQ 응답 리스트
     */
    @Operation(summary = "전체 FAQ 목록 조회(Admin)", description = "비활성화된 FAQ를 포함, 모든 FAQ 목록 조회")
    @GetMapping
    public ResponseEntity<ApiResponse<List<FaqResponse>>> getAllFaqs() {
        List<FaqResponse> response = faqService.getAllFaqsForAdmin();
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "전체 FAQ 조회 완료", response));
    }

    /**
     * [FAQ 작성]
     * 새로운 FAQ 정보 등록
     * @param request FAQ 등록 요청 데이터
     * @return 등록된 FAQ 상세 데이터
     */
    @Operation(summary = "FAQ 작성", description = "새로운 FAQ 정보 등록")
    @PostMapping
    public ResponseEntity<ApiResponse<FaqResponse>> createFaq(
            @RequestBody FaqRequest request) {

        FaqResponse response = faqService.createFaq(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "등록 완료", response));
    }

    /**
     * [FAQ 수정]
     * 기존 FAQ 정보 수정
     * @param id 수정할 FAQ 식별자
     * @param request 수정할 FAQ 데이터
     * @return 수정 결과 응답
     */
    @Operation(summary = "FAQ 수정", description = "기존 FAQ 정보 수정")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> updateFaq(
            @PathVariable("id") Long id
          , @RequestBody FaqRequest request) {

        faqService.updateFaq(id, request);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료"));
    }

    /**
     * [FAQ 삭제]
     * FAQ 데이터 완전 삭제
     * @param id 삭제할 FAQ 식별자
     * @return 삭제 결과 응답
     */
    @Operation(summary = "FAQ 삭제", description = "FAQ 데이터 완전 삭제")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteFaq(
            @PathVariable("id") Long id) {

        faqService.deleteFaq(id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "삭제 완료"));
    }

    /**
     * [FAQ 순서 변경]
     * FAQ들의 노출 순서 일괄 변경
     * @param requests 변경할 FAQ 순서 정보 리스트
     * @return 변경 결과 응답
     */
    @Operation(summary = "FAQ 순서 변경", description = "FAQ들의 노출 순서 일괄 변경")
    @PutMapping("/order")
    public ResponseEntity<ApiResponse<Void>> updateFaqOrder(
            @RequestBody List<FaqRequest> requests) {

        faqService.updateFaqOrder(requests);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "변경 완료"));
    }
}
