package com.romo.expense.dto;

import com.romo.expense.entity.Expense;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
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

    @NotNull(message = "버전 정보는 필수입니다.")
    @Schema(description = "동시성 제어를 위한 현재 버전번호 (DB의 version 값과 일치해야 함)", example = "1")
    private Long version;

    @NotBlank(message = "지출 제목을 입력해주세요.")
    @Schema(description = "지출 제목", example = "점심 식사 (수정)")
    private String title;

    @Schema(description = "카테고리")
    private Expense.ExpenseCategory category;

    @NotNull(message = "지출 금액을 입력해주세요.")
    @PositiveOrZero(message = "금액은 0 이상이어야 합니다.")
    private BigDecimal totalAmount;

    @PositiveOrZero(message = "전체 지출 할인 금액은 0 이상이어야 합니다.")
    @Schema(description = "전체 지출 할인 금액", example = "10000")
    private BigDecimal totalDiscountAmount;

    @Schema(description = "전체 할인금액 배분 방식", example = "RATIO")
    private DiscountDistributionType discountDistributionType;

    @Schema(description = "참여자별 전체 할인금액 배분 목록(CUSTOM 방식)")
    @Valid
    private List<ParticipantDiscountDto> participantDiscounts;

    @NotNull(message = "통화단위는 필수입니다.")
    @Schema(description = "통화단위", example = "KRW")
    private Expense.Currency currency;

    @NotNull(message = "환율은 필수입니다.")
    @Schema(description = "환율 (현지통화 -> KRW)", example = "1.0")
    private BigDecimal exchangeRate;

    @NotNull(message = "지출 유형은 필수입니다.")
    @Schema(description = "지출 유형", example = "SHARED")
    private Expense.ExpenseType expenseType;

    @NotNull(message = "지출 날짜를 선택해주세요.")
    @Schema(description = "지출 일시")
    private LocalDateTime expenseDate;

    @Schema(description = "영수증 이미지 URL")
    private String receiptUrl;

    @Schema(description = "장소 이름/주소")
    private String locationName;

    @Schema(description = "번역된 장소명")
    private String locationNameTranslated;

    @Schema(description = "위도")
    private BigDecimal latitude;

    @Schema(description = "경도")
    private BigDecimal longitude;

    @Valid
    @Schema(description = "세부 항목 리스트")
    private List<ExpenseItemDto> items;

    @Valid
    @NotEmpty(message = "결제자를 최소 한 명 지정해주세요.")
    @Schema(description = "결제인 정보 리스트")
    private List<ExpensePayerDto> payers;

    @Schema(description = "참여자 정보 리스트 (정산 대상)")
    @Valid
    @NotEmpty(message = "사용자는 한 명 이상 필요합니다.")
    private List<ExpenseParticipantDto> participants;

    @Schema(description = "OCR 분석 작업 ID (선택)", example = "ocr_2cdbe03e")
    private String ocrJobId;

    @Size(max = 200, message = "메모는 200자 이내로 입력해주세요.")
    @Schema(description = "메모 (선택, 최대 200자)")
    private String memo;
}
