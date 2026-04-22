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
@Schema(description = "지출 내역 수정 요청 데이터")
public class ExpenseUpdateRequest {

    @NotNull
    @Schema(description = "동시성 제어를 위한 현재 버전번호 (DB의 version 값과 일치해야 함)", example = "1")
    private Long version;

    @NotBlank
    @Schema(description = "지출 제목", example = "점심 식사 (수정)")
    private String title;

    @Schema(description = "카테고리")
    private Expense.ExpenseCategory category;

    @NotNull
    @PositiveOrZero
    private BigDecimal totalAmount;

    @NotNull
    @Schema(description = "지출 일시")
    private LocalDateTime expenseDate;

    @Schema(description = "영수증 이미지 URL")
    private String receiptUrl;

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
