package com.romo.term.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.term.dto.TermAgreementRequest;
import com.romo.term.dto.TermResponse;
import com.romo.term.service.TermService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Terms", description = "약관 API")
@RestController
@RequestMapping("/api/terms")
@RequiredArgsConstructor
public class TermController {

    private final TermService termService;

    @Operation(summary = "활성 약관 목록 조회", description = "현재 활성화된 모든 약관 목록을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<List<TermResponse>>> getAllTerms() {
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "약관 목록을 성공적으로 조회했습니다.", termService.getAllTerms()));
    }

    @Operation(summary = "약관 동의 저장", description = "사용자의 약관 동의 내역을 저장합니다.")
    @PostMapping("/agree")
    public ResponseEntity<ApiResponse<Void>> agreeToTerms(
            @RequestParam Long userId
          , @RequestBody TermAgreementRequest requestDto) {
        termService.saveUserAgreements(userId, requestDto.getTermIds());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "약관 동의 내역이 성공적으로 저장되었습니다."));
    }
}
