package com.romo.expense.entity;

import com.romo.expense.dto.DiscountDistributionType;
import com.romo.common.util.CurrencyAmountValidator;
import com.romo.plan.entity.Plan;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Entity
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "expenses")
public class Expense {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plan_id", nullable = false)
    private Plan plan;

    @Column(name = "title", nullable = false, length = 100)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 30)
    private ExpenseCategory category;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "total_discount_amount", precision = 15, scale = 2)
    private BigDecimal totalDiscountAmount;

    // 수정 화면에서 이전 할인 배분 방식을 그대로 복원하기 위해 저장한다.
    @Enumerated(EnumType.STRING)
    @Column(name = "discount_distribution_type", length = 30)
    private DiscountDistributionType discountDistributionType;

    @Enumerated(EnumType.STRING)
    @Column(name = "currency", nullable = false, length = 10)
    private Currency currency;

    @Column(name = "exchange_rate", nullable = false, precision = 15, scale = 6)
    private BigDecimal exchangeRate;

    @Column(name = "amount_in_krw", nullable = false, precision = 15, scale = 2)
    private BigDecimal amountInKrw;

    @Enumerated(EnumType.STRING)
    @Column(name = "expense_type", nullable = false, length = 30)
    private ExpenseType expenseType;

    @Column(name = "expense_date", nullable = false)
    private LocalDateTime expenseDate;

    @Column(name = "receipt_url", length = 255)
    private String receiptUrl;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ocr_id")
    private ExpenseOcr ocr;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "stt_id")
    private ExpenseOcr stt;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 30)
    private SourceType sourceType;

    @Column(name = "client_temp_id", length = 100)
    private String clientTempId;

    @Column(name = "is_settled", nullable = false)
    private boolean isSettled;

    @Column(name = "memo", length = 200)
    private String memo;

    @Column(name = "location_name", length = 255)
    private String locationName;

    @Column(name = "location_name_translated", length = 255)
    private String locationNameTranslated;

    @Column(name = "latitude", precision = 10, scale = 7)
    private BigDecimal latitude;

    @Column(name = "longitude", precision = 11, scale = 7)
    private BigDecimal longitude;

    @Column(name = "location_accuracy_m", precision = 8, scale = 2)
    private BigDecimal locationAccuracyM;

    @Enumerated(EnumType.STRING)
    @Column(name = "location_source", nullable = false, length = 30)
    private LocationSource locationSource;

    @Column(name = "location_captured_at")
    private LocalDateTime locationCapturedAt;

    @Builder.Default
    @Column(name = "display_order", nullable = false)
    private Integer displayOrder = 0;

    @Builder.Default
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Builder.Default
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Version
    @Column(name = "version")
    private Long version;

    @Column(name = "creator_id", nullable = false)
    private Long creatorId;

    @Column(name = "last_modified_by")
    private Long lastModifiedBy;

    @Column(name = "editing_user_id")
    private Long editingUserId;

    @Column(name = "editing_started_at")
    private LocalDateTime editingStartedAt;

    @Builder.Default
    @OneToMany(mappedBy = "expense", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExpenseItem> items = new ArrayList<>();

    @Builder.Default
    @BatchSize(size = 20)
    @OneToMany(mappedBy = "expense", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExpensePayer> payers = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "expense", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExpenseParticipant> participants = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "expense", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExpenseImage> images = new ArrayList<>();

    public void update(
            String title,
            ExpenseCategory category,
            BigDecimal totalAmount,
            BigDecimal totalDiscountAmount,
            Currency currency,
            BigDecimal exchangeRate,
            ExpenseType expenseType,
            LocalDateTime expenseDate,
            String receiptUrl,
            String locationName,
            String locationNameTranslated,
            BigDecimal latitude,
            BigDecimal longitude,
            String memo
    ) {
        this.title = title;
        this.category = category;
        this.totalAmount = totalAmount;
        this.totalDiscountAmount = totalDiscountAmount;
        this.currency = currency;
        this.exchangeRate = exchangeRate;
        this.expenseType = expenseType;
        this.expenseDate = expenseDate;
        this.receiptUrl = receiptUrl;
        this.locationName = locationName;
        this.locationNameTranslated = locationNameTranslated;
        this.latitude = latitude;
        this.longitude = longitude;
        this.memo = memo;
        this.amountInKrw = calculateKrwAmount();
        this.updatedAt = LocalDateTime.now();
    }

    public BigDecimal calculateKrwAmount() {
        if (this.totalAmount == null || this.exchangeRate == null) return BigDecimal.ZERO;
        // 지출 원통화 총액도 예산과 같은 공통 환산 정책으로 amountInKrw를 맞춘다.
        return CurrencyAmountValidator.calculateAmountInKrw(
                this.currency != null ? this.currency.name() : Currency.KRW.name(),
                this.totalAmount,
                this.exchangeRate
        );
    }

    @Getter @RequiredArgsConstructor
    public enum ExpenseType { PERSONAL("개인 지출"), SHARED("공유 지출"); private final String displayName; }
    @Getter @RequiredArgsConstructor
    public enum SourceType { MANUAL("직접 입력"), OCR("영수증 스캔"), STT("음성 입력"); private final String displayName; }
    @Getter @RequiredArgsConstructor
    public enum LocationSource { NONE("없음"), GPS("GPS 수신"); private final String displayName; }
    @Getter @RequiredArgsConstructor
    public enum ExpenseCategory { FOOD("식비"), AVIATION("항공"), TRANSPORT("교통"), LODGING("숙박"), SHOPPING("쇼핑"), ATTRACTION("관광"), OTHER("기타"); private final String displayName; }
    @Getter @RequiredArgsConstructor
    public enum Currency { KRW("₩"), USD("$"), JPY("¥"), EUR("€"), GBP("£"), CNY("¥"), VND("₫"), THB("฿"), PHP("₱"), ETC("-"); private final String symbol; }
}
