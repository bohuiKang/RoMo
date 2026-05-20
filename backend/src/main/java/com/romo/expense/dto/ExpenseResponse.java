package com.romo.expense.dto;

import com.romo.expense.entity.Expense;
import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "지출 내역 상세 응답 데이터")
public class ExpenseResponse {

    @Schema(description = "지출 고유 ID", example = "100")
    private Long id;

    @Schema(description = "여행 플랜 ID", example = "1")
    private Long planId;

    @Schema(description = "지출 제목", example = "점심 식사")
    private String title;

    @Schema(description = "카테고리 (Enum 명칭)", example = "FOOD")
    private Expense.ExpenseCategory category;

    @Schema(description = "카테고리 한글명 (프론트 표시용)", example = "식비")
    private String categoryDisplayName;

    @Schema(description = "현지 결제 총액", example = "49500")
    private BigDecimal totalAmount;

    @Schema(description = "전체 지출 할인 금액", example = "10000")
    private BigDecimal totalDiscountAmount;

    @Schema(description = "전체 할인금액 배분 방식", example = "RATIO")
    private DiscountDistributionType discountDistributionType;

    @Schema(description = "참여자별 전체 할인금액 배분 결과")
    private List<ParticipantDiscountDto> participantDiscounts;

    @Schema(description = "통화단위 (ISO)", example = "KRW")
    private Expense.Currency currency;

    @Schema(description = "통화 기호 (프론트 표시용)", example = "₩")
    private String currencySymbol;

    @Schema(description = "적용 환율", example = "9.12")
    private BigDecimal exchangeRate;

    @Schema(description = "거주국 통화(KRW) 환산 금액", example = "49500")
    private BigDecimal convertedAmount;

    @Schema(description = "등록 형태 (MANUAL/OCR/STT)")
    private Expense.SourceType sourceType;

    @Schema(description = "지출 유형 (SHARED/PERSONAL)")
    private Expense.ExpenseType expenseType;

    @Schema(description = "지출 발생 일시")
    private LocalDateTime expenseDate;

    @Schema(description = "영수증 이미지 URL")
    private String receiptUrl;

    @Schema(description = "장소 이름/주소 (지도 표시용)", example = "도쿄 타워 이치란 라멘")
    private String locationName;

    @Schema(description = "번역된 장소명")
    private String locationNameTranslated;

    @Schema(description = "위도")
    private BigDecimal latitude;

    @Schema(description = "경도")
    private BigDecimal longitude;

    @Schema(description = "현재 버전 (수정 시 필요)")
    private Long version;

    @Schema(description = "결제자 리스트")
    private List<ExpensePayerDto> payers;

    @Schema(description = "참여자 리스트")
    private List<ExpenseParticipantDto> participants;

    @Schema(description = "지출 항목 리스트")
    private List<ExpenseItemDto> items;

    @Schema(description = "데이터 생성 일시")
    private LocalDateTime createdAt;

    @Schema(description = "정산 완료 여부")
    private boolean isSettled;

    @Schema(description = "메모")
    private String memo;

    @Schema(description = "영수증 이미지 리스트 (모든 조각)")
    private List<ExpenseImageResponse> images;
}
