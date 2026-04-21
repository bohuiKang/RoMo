package com.romo.admin.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.dto.PageResponse;
import com.romo.inquiry.dto.InquiryAnswerRequest;
import com.romo.inquiry.dto.InquiryListResponse;
import com.romo.inquiry.service.InquiryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 관리자 전용 문의 관리 컨트롤러
 */
@Tag(name = "Admin Inquiry", description = "관리자 문의 관리 API")
@RestController
@RequestMapping("/api/admin/inquiry")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminInquiryController {

    private final InquiryService inquiryService;

    /**
     * [문의 목록 비공개 포함 전체 조회]
     * 관리자가 모든 문의글을 검색 및 필터링하여 조회 (페이징 포함)
     * @param search 검색 키워드 (제목, 내용)
     * @param category 카테고리 필터
     * @param status 답변 상태 필터 (WAITING, ANSWERED)
     * @param page 페이지 번호 (0부터 시작)
     * @param size 페이지 당 항목 수
     * @return 페이징 처리된 문의 목록
     */
    @Operation(summary = "문의 목록 전체 조회", description = "관리자 문의 목록 조회(검색, 카테고리/상태 필터, 페이징)")
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<InquiryListResponse>>> getInquiries(
            @RequestParam(required = false) String search
          , @RequestParam(required = false) String category
          , @RequestParam(required = false) String status
          , @RequestParam(defaultValue = "0") int page
          , @RequestParam(defaultValue = "10") int size) {

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "문의 목록 조회 완료",
                inquiryService.getInquiriesForAdmin(search, category, status, pageable)));
    }

    /**
     * [답변 등록]
     * 관리자가 문의사항에 답변을 등록하고 사용자에게 알림 메일을 발신
     * @param authentication 인증 객체
     * @param id 답변을 등록할 문의 식별자
     * @param request 답변 내용이 포함된 요청 DTO
     * @return 답변 등록 결과
     */
    @Operation(summary = "답변 등록", description = "관리자 문의 답변 등록")
    @PostMapping("/{id}/answer")
    public ResponseEntity<ApiResponse<Void>> createAnswer(
            Authentication authentication
          , @PathVariable Long id
          , @RequestBody InquiryAnswerRequest request) {

        inquiryService.createAnswer(authentication, id, request);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "답변 등록 완료"));
    }

    /**
     * [답변 수정]
     * 등록된 답변 내용을 수정하고 알림 메일을 재발신
     * @param authentication 인증 객체
     * @param id 수정할 답변의 문의 식별자
     * @param request 수정할 답변 내용이 포함된 요청 DTO
     * @return 답변 수정 결과
     */
    @Operation(summary = "답변 수정", description = "관리자 문의 답변 수정")
    @PutMapping("/{id}/answer")
    public ResponseEntity<ApiResponse<Void>> updateAnswer(
            Authentication authentication
          , @PathVariable Long id
          , @RequestBody InquiryAnswerRequest request) {

        inquiryService.updateAnswer(authentication, id, request);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "답변 수정 완료"));
    }

    /**
     * [답변 삭제]
     * 특정 문의의 답변 내용을 삭제하고 상태를 대기로 변경
     * @param authentication 인증 객체
     * @param id 답변을 삭제할 문의 식별자
     * @return 답변 삭제 결과
     */
    @Operation(summary = "답변 삭제", description = "관리자 문의 답변 삭제")
    @DeleteMapping("/{id}/answer")
    public ResponseEntity<ApiResponse<Void>> deleteAnswer(
            Authentication authentication
          , @PathVariable Long id) {
            
        inquiryService.deleteAnswer(authentication, id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "답변 삭제 완료"));
    }
}
