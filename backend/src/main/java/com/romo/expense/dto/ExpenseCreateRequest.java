package com.romo.expense.dto;

import com.romo.expense.entity.Expense;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "지출 내역 생성 요청 데이터")
public class ExpenseCreateRequest {

    @NotNull
    @Schema(description = "여행 플랜 ID", example = "1")
    private Long planId;

    @NotBlank
    @Schema(description = "지출 제목", example = "점심 식사")
    private String title;

    @Schema(description = "카테고리", example = "FOOD")
    private Expense.ExpenseCategory category;

    @NotNull
    @PositiveOrZero
    @Schema(description = "공급가액", example = "45000")
    private BigDecimal subtotalAmount;

    @NotNull
    @PositiveOrZero
    @Schema(description = "세금/봉사료 합계", example = "4500")
    private BigDecimal taxAmount;

    @NotNull
    @PositiveOrZero
    @Schema(description = "할인 금액", example = "0")
    private BigDecimal discountAmount;

    @NotNull
    @PositiveOrZero
    @Schema(description = "최종 결제 총액", example = "49500")
    private BigDecimal totalAmount;

    @NotNull
    @Schema(description = "통화코드", example = "KRW")
    private Expense.Currency currency;

    @NotNull
    @Schema(description = "적용 환율", example = "1.0")
    private BigDecimal exchangeRate;

    @NotNull
    @Schema(description = "지출 유형 (SHARED/PERSONAL)", example = "SHARED")
    private Expense.ExpenseType expenseType;

    @NotNull
    @Schema(description = "지출 발생 일시", example = "2026-04-22T12:30:00")
    private LocalDateTime expenseDate;

    @Schema(description = "영수증 이미지 URL")
    private String receiptUrl;

    @Schema(description = "위도")
    private BigDecimal latitude;

    @Schema(description = "경도")
    private BigDecimal longitude;

    @Valid
    @Schema(description = "세부 항목 리스트")
    private List<ExpenseItemDto> items;

    @Valid
    @NotEmpty
    @Schema(description = "결제인 정보 리스트")
    private List<ExpensePayerDto> payers;

    @Valid
    @NotEmpty
    @Schema(description = "참여자 정보 리스트 (정산 대상)")
    private List<ExpenseParticipantDto> participants;
}
