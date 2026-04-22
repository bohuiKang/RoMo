package com.romo.expense.service;

import com.romo.expense.dto.*;
import com.romo.expense.entity.*;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.repository.PlanRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

/**
 * 지출 관리 비즈니스 로직 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final PlanRepository planRepository;
    private final UserRepository userRepository;

    /**
     * [지출 생성]
     */
    @Transactional
    public ExpenseResponse createExpense(ExpenseCreateRequest request, Long userId) {
        Plan plan = planRepository.findById(request.getPlanId())
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 여행 플랜입니다."));

        User creator = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자 정보를 찾을 수 없습니다."));

        // KRW 환산 금액 계산
        BigDecimal amountInKrw = request.getTotalAmount().multiply(request.getExchangeRate());

        // 나만 보기(PERSONAL) 검증: 결제자와 참여자가 오직 본인이어야 함
        if (Expense.ExpenseType.PERSONAL.equals(request.getExpenseType())) {
            boolean isOnlyMePayer = request.getPayers().size() == 1 && 
                                    request.getPayers().get(0).getMemberId().equals(userId);
            boolean isOnlyMeParticipant = request.getParticipants().size() == 1 && 
                                          request.getParticipants().get(0).getMemberId().equals(userId);
            
            if (!isOnlyMePayer || !isOnlyMeParticipant) {
                throw new IllegalArgumentException("나만 보기는 본인만 결제자 및 참여자로 등록된 경우에만 가능합니다.");
            }
        }

        Expense expense = Expense.builder()
                .plan(plan)
                .title(request.getTitle())
                .category(request.getCategory())
                .totalAmount(request.getTotalAmount())
                .currency(request.getCurrency())
                .exchangeRate(request.getExchangeRate())
                .amountInKrw(amountInKrw)
                .expenseType(request.getExpenseType())
                .expenseDate(request.getExpenseDate())
                .receiptUrl(request.getReceiptUrl())
                .locationName(request.getLocationName())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .locationSource(Expense.LocationSource.NONE)
                .sourceType(Expense.SourceType.MANUAL)
                .isSettled(false)
                .build();

        if (request.getItems() != null) {
            request.getItems().forEach(itemDto -> {
                expense.getItems().add(ExpenseItem.builder()
                        .expense(expense)
                        .itemName(itemDto.getItemName())
                        .unitPrice(itemDto.getUnitPrice())
                        .quantity(itemDto.getQuantity())
                        .totalPrice(itemDto.getTotalPrice())
                        .build());
            });
        }

        request.getPayers().forEach(payerDto -> {
            expense.getPayers().add(ExpensePayer.builder()
                    .expense(expense)
                    .memberId(payerDto.getMemberId())
                    .amount(payerDto.getAmount())
                    .build());
        });

        request.getParticipants().forEach(partDto -> {
            expense.getParticipants().add(ExpenseParticipant.builder()
                    .expense(expense)
                    .memberId(partDto.getMemberId())
                    .amount(partDto.getAmount())
                    .build());
        });

        Expense savedExpense = expenseRepository.save(expense);
        log.info("[지출 생성] 신규 지출 등록 완료: ID={}, 생성자={}", savedExpense.getId(), creator.getUsername());

        return convertToResponse(savedExpense);
    }

    /**
     * [지출 수정]
     */
    @Transactional
    public ExpenseResponse updateExpense(Long id, ExpenseUpdateRequest request, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("지출 내역을 찾을 수 없습니다."));

        if (expense.getVersion() != null && !expense.getVersion().equals(request.getVersion())) {
            throw new RuntimeException("다른 사용자가 이미 수정한 데이터입니다. 다시 시도해주세요.");
        }

        expense.update(
                request.getTitle(),
                request.getCategory(),
                request.getTotalAmount(),
                request.getExpenseDate(),
                request.getReceiptUrl()
        );

        log.info("[지출 수정] 지출 내역 수정 완료: ID={}", id);
        return convertToResponse(expense);
    }

    /**
     * [지출 삭제]
     */
    @Transactional
    public void deleteExpense(Long id, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("지출 내역을 찾을 수 없습니다."));

        expenseRepository.delete(expense);
        log.info("[지출 삭제] 지출 내역 삭제 완료: ID={}", id);
    }

    /**
     * [여행별 지출 목록 조회]
     */
    public List<ExpenseResponse> getExpensesByPlan(Long planId) {
        List<Expense> expenses = expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(planId);
        return expenses.stream()
                .map(this::convertToResponse)
                .collect(Collectors.toList());
    }

    /**
     * [지출 상세 조회]
     */
    public ExpenseResponse getExpenseDetail(Long id) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("지출 내역을 찾을 수 없습니다."));
        return convertToResponse(expense);
    }

    /**
     * [엔티티 -> 응답 DTO 변환]
     */
    /**
     * [지출 순서 일괄 업데이트]
     * 드래그 앤 드롭 등으로 변경된 지출 순서를 일괄 반영
     */
    @Transactional
    public void updateExpenseOrders(List<Long> expenseIds) {
        for (int i = 0; i < expenseIds.size(); i++) {
            Long expenseId = expenseIds.get(i);
            int newOrder = i + 1; // 1부터 시작하는 순서 부여
            expenseRepository.findById(expenseId).ifPresent(expense -> {
                expense.setDisplayOrder(newOrder);
            });
        }
    }

    // [엔티티 -> 응답 DTO 변환]
    private ExpenseResponse convertToResponse(Expense expense) {
        return ExpenseResponse.builder()
                .id(expense.getId())
                .planId(expense.getPlan().getId())
                .title(expense.getTitle())
                .category(expense.getCategory())
                .categoryDisplayName(expense.getCategory() != null ? expense.getCategory().getDisplayName() : null)
                .totalAmount(expense.getTotalAmount())
                .currency(expense.getCurrency())
                .currencySymbol(expense.getCurrency() != null ? expense.getCurrency().getSymbol() : null)
                .convertedAmount(expense.getTotalAmount().multiply(expense.getExchangeRate()))
                .sourceType(expense.getSourceType())
                .expenseType(expense.getExpenseType())
                .expenseDate(expense.getExpenseDate())
                .receiptUrl(expense.getReceiptUrl())
                .locationName(expense.getLocationName())
                .latitude(expense.getLatitude())
                .longitude(expense.getLongitude())
                .version(expense.getVersion())
                .payers(expense.getPayers().stream()
                        .map(p -> {
                            User user = userRepository.findById(p.getMemberId()).orElse(null);
                            return ExpensePayerDto.builder()
                                    .memberId(p.getMemberId())
                                    .nickname(user != null ? user.getUsername() : "알 수 없는 사용자")
                                    .profileImageUrl(user != null ? user.getProfileImageUrl() : null)
                                    .amount(p.getAmount())
                                    .build();
                        })
                        .collect(Collectors.toList()))
                .participants(expense.getParticipants().stream()
                        .map(p -> {
                            User user = userRepository.findById(p.getMemberId()).orElse(null);
                            return ExpenseParticipantDto.builder()
                                    .memberId(p.getMemberId())
                                    .nickname(user != null ? user.getUsername() : "알 수 없는 사용자")
                                    .profileImageUrl(user != null ? user.getProfileImageUrl() : null)
                                    .amount(p.getAmount())
                                    .build();
                        })
                        .collect(Collectors.toList()))
                .items(expense.getItems().stream()
                        .map(i -> ExpenseItemDto.builder()
                                .itemName(i.getItemName())
                                .unitPrice(i.getUnitPrice())
                                .quantity(i.getQuantity())
                                .totalPrice(i.getTotalPrice())
                                .build())
                        .collect(Collectors.toList()))
                .createdAt(expense.getCreatedAt())
                .build();
    }
}
