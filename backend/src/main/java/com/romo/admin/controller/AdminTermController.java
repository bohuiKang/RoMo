package com.romo.admin.controller;

import com.romo.admin.dto.AdminTermCreateRequest;
import com.romo.admin.dto.AdminTermResponse;
import com.romo.admin.dto.AdminTermUpdateRequest;
import com.romo.common.dto.ApiResponse;
import com.romo.term.service.TermService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Admin Terms", description = "관리자 약관 관리 API")
@RestController
@RequestMapping("/api/admin/terms")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminTermController {

    private final TermService termService;

    @Operation(summary = "전체 약관 목록 조회", description = "관리자가 비활성화된 약관을 포함한 모든 약관 목록을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<List<AdminTermResponse>>> getAllTerms() {
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "전체 약관 목록을 성공적으로 조회했습니다.", termService.getAllTermsForAdmin()));
    }

    @Operation(summary = "새로운 약관 등록", description = "관리자가 새로운 약관을 시스템에 등록합니다.")
    @PostMapping
    public ResponseEntity<ApiResponse<AdminTermResponse>> createTerm(
            @RequestBody AdminTermCreateRequest requestDto) {
        AdminTermResponse response = termService.createTerm(requestDto);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "약관이 성공적으로 등록되었습니다.", response));
    }

    @Operation(summary = "약관 수정", description = "관리자가 기존 약관의 내용을 수정합니다.")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<AdminTermResponse>> updateTerm(
            @PathVariable Long id
          , @RequestBody AdminTermUpdateRequest requestDto) {
        AdminTermResponse response = termService.updateTerm(id, requestDto);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "약관이 성공적으로 수정되었습니다.", response));
    }

    @Operation(summary = "약관 삭제", description = "관리자가 특정 약관을 시스템에서 삭제합니다.")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteTerm(@PathVariable Long id) {
        termService.deleteTerm(id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "약관이 성공적으로 삭제되었습니다."));
    }
}
