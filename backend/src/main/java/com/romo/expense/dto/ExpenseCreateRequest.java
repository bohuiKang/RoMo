package com.romo.expense.dto;

import com.romo.expense.entity.Expense;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "지출 생성 요청 데이터")
public class ExpenseCreateRequest {

    @NotNull(message = "플랜 ID는 필수입니다.")
    @Schema(description = "여행 플랜 ID", example = "1")
    private Long planId;

    @NotBlank(message = "지출 제목을 입력해주세요.")
    @Schema(description = "지출 제목", example = "점심 식사")
    private String title;

    @Schema(description = "카테고리", example = "FOOD")
    private Expense.ExpenseCategory category;

    @NotNull
    @PositiveOrZero
    @Schema(description = "결제 총액", example = "49500")
    private BigDecimal totalAmount;

    @PositiveOrZero
    @Schema(description = "전체 지출 할인 금액", example = "10000")
    private BigDecimal totalDiscountAmount;

    @Schema(description = "전체 할인금액 배분 방식", example = "RATIO")
    private DiscountDistributionType discountDistributionType;

    @Schema(description = "참여자별 전체 할인금액 배분 목록(CUSTOM 방식)")
    @Valid
    private List<ParticipantDiscountDto> participantDiscounts;

    @NotNull
    @Schema(description = "통화단위", example = "KRW")
    private Expense.Currency currency;

    @NotNull
    @Schema(description = "환율 (현지통화 -> KRW)", example = "1.0")
    private BigDecimal exchangeRate;

    @NotNull
    @Schema(description = "지출 유형", example = "SHARED")
    private Expense.ExpenseType expenseType;

    @NotNull
    @Schema(description = "지출 발생 일시")
    private LocalDateTime expenseDate;

    @Schema(description = "영수증 이미지 URL")
    private String receiptUrl;

    @Schema(description = "영수증 이미지 S3 키 리스트 (멀티 조각 지원)")
    private List<String> receiptKeys;

    @Schema(description = "장소 이름/주소", example = "도쿄 타워 이치란 라멘")
    private String locationName;

    @Schema(description = "번역된 장소명", example = "Blue Bottle Coffee")
    private String locationNameTranslated;

    @Schema(description = "위도")
    private BigDecimal latitude;

    @Schema(description = "경도")
    private BigDecimal longitude;

    @Schema(description = "결제자 정보 리스트")
    @Valid
    @NotEmpty(message = "결제자는 한 명 이상 필요합니다.")
    private List<ExpensePayerDto> payers;

    @Schema(description = "참여자 정보 리스트")
    @Valid
    @NotEmpty(message = "사용자는 한 명 이상 필요합니다.")
    private List<ExpenseParticipantDto> participants;

    @Schema(description = "세부 품목 정보 리스트 (선택)")
    @Valid
    private List<ExpenseItemDto> items;

    @Schema(description = "OCR 분석 작업 ID (선택)<br>" +
            "- OCR 분석 결과를 기반으로 지출을 생성할 때 사용하는 jobId<br>" +
            "- `sttJobId`와 동시에 보낼 수 없음", example = "ocr_2cdbe03e")
    private String ocrJobId;

    @Schema(description = "STT 분석 작업 ID (선택)<br>" +
            "- STT 분석 결과를 기반으로 지출을 생성할 때 사용하는 jobId<br>" +
            "- `POST /api/v1/stt/analyze` 응답의 `jobId`를 사용<br>" +
            "- `ocrJobId`와 동시에 보낼 수 없음<br>" +
            "- 성공한 STT job만 연결 가능", example = "stt_1234abcd")
    private String sttJobId;

    @Size(max = 200, message = "메모는 200자 이내로 입력해주세요.")
    @Schema(description = "메모 (선택, 최대 200자)")
    private String memo;
}
