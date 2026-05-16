package com.romo.admin.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.dto.PageResponse;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin OCR", description = "관리자 OCR 결과 조회 API")
@RestController
@RequestMapping("/api/admin/ocr")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminOcrController {

    private final ExpenseOcrRepository expenseOcrRepository;
    private final UserRepository userRepository;

    @Operation(summary = "OCR 결과 목록 조회", description = "관리자 화면에서 사용할 OCR 분석 결과 목록을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<OcrResultResponse>>> getOcrResults(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<ExpenseOcr> ocrPage = expenseOcrRepository.findAll(pageable);

        // 요청자 ID → 이름 매핑
        Set<Long> requesterIds = ocrPage.getContent().stream()
                .filter(o -> o.getRequesterId() != null)
                .map(ExpenseOcr::getRequesterId)
                .collect(Collectors.toSet());

        Map<Long, String> requesterNames = userRepository.findAllById(requesterIds).stream()
                .collect(Collectors.toMap(User::getId, User::getUsername));

        Page<OcrResultResponse> result = ocrPage.map(ocr -> OcrResultResponse.of(ocr, requesterNames.get(ocr.getRequesterId())));

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "OCR 결과 목록 조회 완료",
                PageResponse.of(
                        result.getContent(),
                        result.getTotalElements(),
                        result.getTotalPages(),
                        result.hasNext()
                )
        ));
    }

    public record OcrResultResponse(
            Long id,
            String jobId,
            Long requesterId,
            String requesterName,
            String ocrEngine,
            Double ocrConfidence,
            String modelUsed,
            Double elapsedSec,
            Boolean success,
            String category,
            String taskType,
            String rawText,
            LocalDateTime createdAt
    ) {
        public static OcrResultResponse of(ExpenseOcr ocr, String requesterName) {
            return new OcrResultResponse(
                    ocr.getId(),
                    ocr.getJobId(),
                    ocr.getRequesterId(),
                    requesterName != null ? requesterName : "-",
                    ocr.getOcrEngine(),
                    ocr.getOcrConfidence(),
                    ocr.getModelUsed(),
                    ocr.getElapsedSec(),
                    ocr.getSuccess(),
                    ocr.getCategory() != null ? ocr.getCategory().name() : null,
                    ocr.getTaskType(),
                    ocr.getRawText(),
                    ocr.getCreatedAt()
            );
        }
    }
}
