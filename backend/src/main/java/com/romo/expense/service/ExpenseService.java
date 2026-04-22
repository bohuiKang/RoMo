package com.romo.expense.service;

import com.romo.expense.dto.ExpenseCreateRequest;
import com.romo.expense.dto.ExpenseResponse;
import com.romo.expense.dto.ExpenseUpdateRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class ExpenseService {

    /**
     * [지출 생성]
     */
    @Transactional
    public ExpenseResponse createExpense(ExpenseCreateRequest request, String userEmail) {
        // TODO: 구현 필요
        return null;
    }

    /**
     * [지출 수정]
     */
    @Transactional
    public ExpenseResponse updateExpense(Long id, ExpenseUpdateRequest request, String userEmail) {
        // TODO: 구현 필요
        return null;
    }

    /**
     * [지출 삭제]
     */
    @Transactional
    public void deleteExpense(Long id, String userEmail) {
        // TODO: 구현 필요
    }

    /**
     * [여행별 지출 목록 조회]
     */
    public List<ExpenseResponse> getExpensesByPlan(Long planId) {
        // TODO: 구현 필요
        return List.of();
    }

    /**
     * [지출 상세 조회]
     */
    public ExpenseResponse getExpenseDetail(Long id) {
        // TODO: 구현 필요
        return null;
    }
}
