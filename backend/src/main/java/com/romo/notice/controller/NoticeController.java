package com.romo.notice.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.dto.PageResponse;
import com.romo.notice.dto.NoticeRequest;
import com.romo.notice.dto.NoticeResponse;
import com.romo.notice.service.NoticeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notices")
@RequiredArgsConstructor
public class NoticeController {

    private final NoticeService noticeService;

    /**
     * 공지사항 목록 조회
     * GET /api/notices?page=0&size=10
     */
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<NoticeResponse>>> getNotices(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        PageResponse<NoticeResponse> result = noticeService.getNotices(pageable);
        return ResponseEntity.ok(ApiResponse.success(200, "공지사항 목록 조회 성공", result));
    }

    /**
     * 공지사항 상세 조회
     * GET /api/notices/{id}
     */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<NoticeResponse>> getNotice(@PathVariable Long id) {
        NoticeResponse result = noticeService.getNotice(id);
        return ResponseEntity.ok(ApiResponse.success(200, "공지사항 조회 성공", result));
    }

    /**
     * 플로팅 공지사항 목록 조회 (상단 배너용)
     * GET /api/notices/floating
     */
    @GetMapping("/floating")
    public ResponseEntity<ApiResponse<List<NoticeResponse>>> getFloatingNotices() {
        List<NoticeResponse> result = noticeService.getFloatingNotices();
        return ResponseEntity.ok(ApiResponse.success(200, "플로팅 공지사항 조회 성공", result));
    }

    /**
     * 공지사항 등록 (ADMIN 전용)
     * POST /api/notices
     */
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<NoticeResponse>> createNotice(
            @Valid @RequestBody NoticeRequest request,
            @AuthenticationPrincipal String currentUserEmail
    ) {
        NoticeResponse result = noticeService.createNotice(request, currentUserEmail);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(201, "공지사항 등록 성공", result));
    }

    /**
     * 공지사항 수정 (ADMIN 전용)
     * PUT /api/notices/{id}
     */
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<NoticeResponse>> updateNotice(
            @PathVariable Long id,
            @Valid @RequestBody NoticeRequest request
    ) {
        NoticeResponse result = noticeService.updateNotice(id, request);
        return ResponseEntity.ok(ApiResponse.success(200, "공지사항 수정 성공", result));
    }

    /**
     * 공지사항 삭제 (ADMIN 전용)
     * DELETE /api/notices/{id}
     */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteNotice(@PathVariable Long id) {
        noticeService.deleteNotice(id);
        return ResponseEntity.ok(ApiResponse.success(200, "공지사항 삭제 성공", null));
    }

    /**
     * 공지사항 플로팅 상태 토글
     * PATCH /api/notices/{id}/floating
     */
    @PatchMapping("/{id}/floating")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<NoticeResponse>> toggleFloating(@PathVariable Long id) {
        NoticeResponse result = noticeService.toggleFloating(id);
        return ResponseEntity.ok(ApiResponse.success(200, "플로팅 상태 변경 성공", result));
    }
}
