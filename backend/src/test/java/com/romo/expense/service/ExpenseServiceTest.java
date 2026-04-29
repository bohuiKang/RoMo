package com.romo.expense.service;

import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseItem;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.entity.ItemParticipant;
import com.romo.member.entity.Member;
import com.romo.member.repository.MemberRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.groups.Tuple.tuple;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExpenseServiceTest {

    @Mock
    private MemberRepository memberRepository;

    @Mock
    private UserRepository userRepository;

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
    void getMemberUserMapIgnoresTempMembersWithoutUserId() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null
        );
        Member realMember = Member.builder()
                .planId(1L)
                .userId(10L)
                .build();
        ReflectionTestUtils.setField(realMember, "id", 100L);

        Member tempMember = Member.createTemp(1L, "temp");
        ReflectionTestUtils.setField(tempMember, "id", 200L);

        User user = User.builder()
                .email("real@romo.com")
                .username("real")
                .build();
        ReflectionTestUtils.setField(user, "id", 10L);

        when(memberRepository.findAllById(Set.of(100L, 200L))).thenReturn(List.of(realMember, tempMember));
        when(userRepository.findAllById(Set.of(10L))).thenReturn(List.of(user));

        Map<Long, User> userMap = ReflectionTestUtils.invokeMethod(service, "getMemberUserMap", Set.of(100L, 200L));

        assertThat(userMap).containsEntry(100L, user);
        assertThat(userMap).doesNotContainKey(200L);
    }

    @Test
    void getAllUsersInPlanIgnoresTempMembersWithoutUserId() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null
        );
        Member realMember = Member.builder()
                .planId(1L)
                .userId(10L)
                .build();
        ReflectionTestUtils.setField(realMember, "id", 100L);

        Member tempMember = Member.createTemp(1L, "temp");
        ReflectionTestUtils.setField(tempMember, "id", 200L);

        User user = User.builder()
                .email("real@romo.com")
                .username("real")
                .build();
        ReflectionTestUtils.setField(user, "id", 10L);

        when(memberRepository.findAllByPlanId(1L)).thenReturn(List.of(realMember, tempMember));
        when(userRepository.findAllById(Set.of(10L))).thenReturn(List.of(user));

        Map<Long, User> userMap = ReflectionTestUtils.invokeMethod(service, "getAllUsersInPlan", 1L);

        assertThat(userMap).containsEntry(100L, user);
        assertThat(userMap).doesNotContainKey(200L);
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
