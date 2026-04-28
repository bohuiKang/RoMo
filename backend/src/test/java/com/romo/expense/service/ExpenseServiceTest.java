package com.romo.expense.service;

import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseItem;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.entity.ItemParticipant;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.groups.Tuple.tuple;

class ExpenseServiceTest {

    private final ExpenseService expenseService = new ExpenseService(
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null
    );

    @Test
    void recalculateParticipantAmountsIfNeededUsesSortedFallbackParticipantIdsFromItems() {
        Expense expense = expense();
        ExpenseItem itemWithParticipants = item(expense, "숙소", 10000);
        itemWithParticipants.getParticipants().add(itemParticipant(itemWithParticipants, 20L, 4000));
        itemWithParticipants.getParticipants().add(itemParticipant(itemWithParticipants, 10L, 6000));

        ExpenseItem itemWithoutParticipants = item(expense, "택시", 5000);

        expense.getItems().add(itemWithParticipants);
        expense.getItems().add(itemWithoutParticipants);

        ReflectionTestUtils.invokeMethod(expenseService, "recalculateParticipantAmountsIfNeeded", expense);

        assertThat(expense.getParticipants())
                .extracting(ExpenseParticipant::getMemberId, ExpenseParticipant::getAmount)
                .containsExactlyInAnyOrder(
                        tuple(10L, BigDecimal.valueOf(8500)),
                        tuple(20L, BigDecimal.valueOf(6500))
                );
    }

    @Test
    void recalculateParticipantAmountsIfNeededRejectsMismatchedItemParticipantSum() {
        Expense expense = expense();
        ExpenseItem item = item(expense, "식사", 10000);
        item.getParticipants().add(itemParticipant(item, 10L, 3000));
        item.getParticipants().add(itemParticipant(item, 20L, 3000));
        expense.getItems().add(item);

        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(expenseService, "recalculateParticipantAmountsIfNeeded", expense))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private Expense expense() {
        return Expense.builder()
                .title("expense")
                .totalAmount(BigDecimal.valueOf(15000))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(1L)
                .build();
    }

    private ExpenseItem item(Expense expense, String itemName, int totalPrice) {
        return ExpenseItem.builder()
                .expense(expense)
                .itemName(itemName)
                .totalPrice(BigDecimal.valueOf(totalPrice))
                .build();
    }

    private ItemParticipant itemParticipant(ExpenseItem item, Long memberId, int amount) {
        return ItemParticipant.builder()
                .expenseItem(item)
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }
}
