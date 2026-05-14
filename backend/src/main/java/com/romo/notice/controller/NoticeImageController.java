package com.romo.notice.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.notice.service.NoticeImageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/notices/images")
@RequiredArgsConstructor
public class NoticeImageController {

    private final NoticeImageService noticeImageService;

    /**
     * 공지사항 이미지 업로드
     * 관리자만 가능하도록 설정 (ROLE_ADMIN)
     */
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, String>>> uploadImage(@RequestParam("file") MultipartFile file) {
        String key = noticeImageService.uploadImage(file);
        String url = noticeImageService.getImageUrl(key);
        
        return ResponseEntity.ok(ApiResponse.success(200, "이미지 업로드 성공", Map.of("url", url)));
    }
}
