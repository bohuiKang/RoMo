package com.romo.expense.controller;

import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.expense.service.OcrMessageProducer;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@Tag(name = "Expense OCR", description = "영수증 OCR 분석 관련 API")
@RestController
@RequestMapping("/api/v1/ocr")
@RequiredArgsConstructor
public class ExpenseOcrController {

    private final ExpenseOcrRepository expenseOcrRepository;
    private final OcrMessageProducer ocrMessageProducer;

    /**
     * 영수증 스캔 및 임시 OCR 결과 생성
     * - 지출이 실제 생성되기 전, 사진 키를 받아 Redis 큐에 작업을 위임하고 job_id를 반환함
     */
    @Operation(summary = "영수증 스캔 요청", description = "S3에 업로드된 영수증 사진의 키를 받아 비동기 분석을 시작합니다.")
    @PostMapping("/scan")
    public ResponseEntity<?> scanReceipt(@RequestParam("s3Key") String s3Key, @RequestAttribute("userId") Long userId) {
        // 1. 고유 Job ID 생성 (중복 방지를 위해 짧은 UUID 활용)
        String jobId = "ocr_" + UUID.randomUUID().toString().substring(0, 8);
        
        // 2. 초기 OCR 레코드 생성 (비어있는 상태로 DB 선점)
        ExpenseOcr ocrResult = ExpenseOcr.builder()
                .jobId(jobId)
                .ocrEngine("GEMINI_VISION")
                .build();
        expenseOcrRepository.save(ocrResult);

        // 3. Redis 큐에 분석 작업 투입
        ocrMessageProducer.pushOcrTask(jobId, s3Key, userId);

        // 4. 클라이언트가 Polling에 사용할 job_id 즉시 반환
        return ResponseEntity.ok(Map.of(
            "job_id", jobId,
            "status", "PENDING",
            "message", "영수증 분석이 시작되었습니다."
        ));
    }
}
