package com.romo.expense.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "expenses")
public class Expense {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "plan_id", nullable = false)
    private Long planId;

    @Column(name = "title", nullable = false, length = 100)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 30)
    private ExpenseCategory category;

    @Column(name = "subtotal_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal subtotalAmount;

    @Column(name = "tax_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal taxAmount;

    @Column(name = "service_charge", nullable = false, precision = 15, scale = 2)
    private BigDecimal serviceCharge;

    @Column(name = "discount_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal discountAmount;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount;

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

    @Column(name = "ocr_raw_data", columnDefinition = "TEXT")
    private String ocrRawData;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 30)
    private SourceType sourceType;

    @Column(name = "client_temp_id", length = 100)
    private String clientTempId;

    @Column(name = "is_settled", nullable = false)
    private boolean isSettled;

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

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    // 추후 고도화를 위한 컬럼
    // 낙관적 잠금(Optimistic Locking)
    @Version
    @Column(name = "version")
    private Long version;

    @Column(name = "last_modified_by")
    private Long lastModifiedBy;

    @Column(name = "editing_user_id")
    private Long editingUserId;

    @Column(name = "editing_started_at")
    private LocalDateTime editingStartedAt;

    public enum ExpenseType {
        PERSONAL, // 개인
        SHARED // 공유
    }

    public enum SourceType {
        MANUAL, // 수동
        OCR // OCR
    }

    public enum LocationSource {
        NONE, // 없음
        GPS // GPS
    }

    public enum ExpenseCategory {
        FOOD,           // 식비
        TRANSPORT,      // 교통
        LODGING,        // 숙박
        SHOPPING,       // 쇼핑
        ATTRACTION,     // 관광
        OTHER           // 기타
    }

    public enum Currency {
        // 주요 통화 (Top Traded)
        KRW, USD, JPY, EUR, GBP, CNY, AUD, CAD, CHF, HKD, SGD,
        
        // 아시아/오세아니아
        TWD, THB, VND, PHP, IDR, MYR, INR, NZD, MOP, KHR, LAK, 
        MMK, MNT, PKR, LKR, BDT, KZT, UZS,
        
        // 중동/아프리카
        AED, SAR, QAR, KWD, BHD, OMR, ILS, TRY, EGP, ZAR, 
        MAD, KES, NGN, GHS,
        
        // 유럽 (비유로존)
        SEK, NOK, DKK, PLN, CZK, HUF, RON, BGN, ISK, UAH, RUB,
        
        // 미주
        MXN, BRL, ARS, CLP, COP, PEN, UYU,
        
        // 기타
        ETC
    }
}
