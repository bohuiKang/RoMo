package com.romo.inquiry.controller;

import com.romo.auth.service.AuthSessionValidator;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import com.romo.common.dto.ApiResponse;
import com.romo.common.dto.PageResponse;
import com.romo.inquiry.dto.InquiryAnswerRequest;
import com.romo.inquiry.dto.InquiryListResponse;
import com.romo.inquiry.dto.InquiryRequest;
import com.romo.inquiry.dto.InquiryResponse;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import com.romo.inquiry.service.InquiryService;

/**
 * 문의 관리 컨트롤러
 */
@Tag(name = "Inquiry", description = "문의 관리 API")
@RestController
@RequestMapping("/api/inquiry")
@RequiredArgsConstructor
public class InquiryController {

    private final InquiryService inquiryService;
    private final com.romo.common.ratelimit.RateLimitService rateLimitService;
    private final AuthSessionValidator authSessionValidator;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.trust-forwarded-header:false}")
    private boolean trustForwardedHeader;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.trusted-proxies:127.0.0.1,0:0:0:0:0:0:0:1}")
    private java.util.List<String> trustedProxies;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.inquiry.limit:3}")
    private int inquiryLimit;
    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.inquiry.window-seconds:600}")
    private int inquiryWindow;

    private void requireActiveSession(jakarta.servlet.http.HttpServletRequest request,
                                      jakarta.servlet.http.HttpServletResponse response) {
        // 문의 내역/상세는 개인 문의 내용이 포함되므로 accessToken만 남은 만료 세션에서는 보여주지 않는다.
        authSessionValidator.requireActiveRefreshSession(request, response);
    }

    /**
     * [문의 등록]
     * 사용자 문의 등록
     */
    @Operation(summary = "문의 등록", description = "사용자 문의 등록")
    @PostMapping
    public ResponseEntity<ApiResponse<Void>> createInquiry(
            Authentication authentication,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            @RequestBody InquiryRequest request) {

        String key = com.romo.common.ratelimit.RateLimitKeyUtil.generateKey("inquiry", httpRequest, null, trustForwardedHeader, trustedProxies);
        rateLimitService.checkRateLimit(key, inquiryLimit, inquiryWindow);

        inquiryService.createInquiry(authentication, request);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "문의가 등록되었습니다."));
    }

    /**
     * [문의 목록 조회]
     * 사용자 문의 목록 조회(검색(제목, 내용), 페이징)
     */
    @Operation(summary = "문의 목록 조회", description = "사용자 문의 목록 조회(검색(제목, 내용), 카테고리 필터, 페이징)")
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<InquiryListResponse>>> getInquiries(
            @RequestParam(required = false) String search
          , @RequestParam(required = false) String category
          , @RequestParam(defaultValue = "0") int page
          , @RequestParam(defaultValue = "10") int size) {

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "문의 목록 조회 완료", 
                inquiryService.getInquiries(search, category, pageable)));
    }

    /**
     * [본인 문의 목록 조회]
     * 로그인된 사용자의 문의 목록 조회
     */
    @Operation(summary = "본인 문의 목록 조회", description = "로그인된 사용자의 본인 작성 문의 목록 조회")
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<PageResponse<InquiryListResponse>>> getMyInquiries(
            Authentication authentication
          , @RequestParam(defaultValue = "0") int page
          , @RequestParam(defaultValue = "10") int size
          , jakarta.servlet.http.HttpServletRequest httpRequest
          , jakarta.servlet.http.HttpServletResponse httpResponse) {

        // 내 문의 목록은 회원 개인 데이터라 refresh 세션이 끊긴 상태에서는 조회를 막는다.
        requireActiveSession(httpRequest, httpResponse);
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "본인 문의 목록 조회 완료", 
                inquiryService.getMyInquiries(authentication, pageable)));
    }

    /**
     * [문의 상세 조회]
     * 사용자 문의 상세 조회
     */
    @Operation(summary = "문의 상세 조회", description = "사용자 문의 상세 조회")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<InquiryResponse>> getInquiryById(
            Authentication authentication
          , @PathVariable Long id
          , jakarta.servlet.http.HttpServletRequest httpRequest
          , jakarta.servlet.http.HttpServletResponse httpResponse) {

        // 문의 상세에는 작성 내용과 답변이 포함되므로 refresh 세션이 유효할 때만 열람한다.
        requireActiveSession(httpRequest, httpResponse);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "문의 상세 조회 완료",
                inquiryService.getInquiryById(authentication, id)));
    }

    /**
     * [문의 수정]
     * 사용자 문의 수정(제목, 내용 수정, 비회원의 경우 이메일 수정), (답변이 있는 경우 수정 불가능)
     */
    @Operation(summary = "문의 수정", description = "사용자 문의 수정(제목, 내용 수정, 비회원의 경우 이메일 수정), (답변이 있는 경우 수정 불가능)")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> updateInquiry(
            Authentication authentication
          , @PathVariable Long id
          , @RequestBody InquiryRequest request
          , jakarta.servlet.http.HttpServletRequest httpRequest
          , jakarta.servlet.http.HttpServletResponse httpResponse) {

        // 문의 수정은 개인 문의 내용을 바꾸는 작업이므로 refresh 세션이 남아있는 사용자만 허용한다.
        requireActiveSession(httpRequest, httpResponse);
        inquiryService.updateInquiry(authentication, id, request);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "문의 수정 완료"));
    }

    /**
     * [문의 삭제]
     * 사용자 문의 삭제(답변이 있는 경우 삭제 불가능)
     */
    @Operation(summary = "문의 삭제", description = "사용자 문의 삭제(답변이 있는 경우 삭제 불가능)")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteInquiry(
            Authentication authentication
          , @PathVariable Long id
          , jakarta.servlet.http.HttpServletRequest httpRequest
          , jakarta.servlet.http.HttpServletResponse httpResponse) {

        // 문의 삭제는 accessToken만 남은 만료 세션에서 실행되지 않도록 refresh 세션을 한 번 더 확인한다.
        requireActiveSession(httpRequest, httpResponse);
        inquiryService.deleteInquiry(authentication, id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "문의 삭제 완료"));
    }


}
