package com.romo.expense.entity;

import com.romo.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * 영수증 OCR 분석 결과 상세 엔티티
 */
@Entity
@Getter
@Table(name = "expense_ocr_results")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ExpenseOcr extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "job_id", unique = true, nullable = false, length = 50)
    private String jobId;

    @Column(name = "requester_id")
    private Long requesterId;

    @Column(name = "ocr_engine", length = 30)
    private String ocrEngine;

    @Column(name = "ocr_confidence")
    private Double ocrConfidence;

    @Column(name = "model_used", length = 50)
    private String modelUsed;

    @Column(name = "elapsed_sec")
    private Double elapsedSec;

    @Column(name = "success")
    private Boolean success;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 30)
    private Expense.ExpenseCategory category;

    @Column(name = "task_type", length = 20)
    private String taskType;

    /**
     * OCR에서 추출된 원본 JSON 데이터
     */
    @Lob
    @Column(name = "raw_text", columnDefinition = "TEXT")
    private String rawText;

    @Builder
    public ExpenseOcr(String jobId, Long requesterId, String ocrEngine, Double ocrConfidence,
                      String modelUsed, Double elapsedSec, String rawText, String taskType) {
        this.jobId = jobId;
        this.requesterId = requesterId;
        this.ocrEngine = ocrEngine;
        this.ocrConfidence = ocrConfidence;
        this.modelUsed = modelUsed;
        this.elapsedSec = elapsedSec;
        this.rawText = rawText;
        this.taskType = taskType != null ? taskType : "OCR";
    }

    public void updateResult(String ocrEngine, Double ocrConfidence, String modelUsed, Double elapsedSec, String rawText, Boolean success, Expense.ExpenseCategory category, String taskType) {
        this.ocrEngine = ocrEngine;
        this.ocrConfidence = ocrConfidence;
        this.modelUsed = modelUsed;
        this.elapsedSec = elapsedSec;
        this.rawText = rawText;
        this.success = success;
        this.category = category;
        if (taskType != null) {
            this.taskType = taskType;
        }
    }
}
