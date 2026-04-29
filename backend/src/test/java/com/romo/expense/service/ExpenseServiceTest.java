package com.romo.expense.service;

import com.romo.expense.dto.ExpenseItemDto;
import com.romo.expense.dto.ExpensePayerDto;
import com.romo.expense.dto.ExpenseParticipantDto;
import com.romo.expense.dto.ItemParticipantDto;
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
import static org.assertj.core.api.Assertions.assertThatCode;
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

    @Test
    void validateExpenseAmountConsistencyRejectsMismatchedItemTotal() {
        assertThatThrownBy(() -> validateExpenseAmountConsistency(
                15000,
                List.of(itemDto("item1", 10000), itemDto("item2", 4000)),
                List.of(payerDto(1L, 15000)),
                List.of(participantDto(1L, 15000))
        )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("항목 합계");
    }

    @Test
    void validateExpenseAmountConsistencyRejectsMismatchedPayerTotal() {
        assertThatThrownBy(() -> validateExpenseAmountConsistency(
                15000,
                List.of(itemDto("item1", 15000)),
                List.of(payerDto(1L, 10000)),
                List.of(participantDto(1L, 15000))
        )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("결제자 금액 합계");
    }

    @Test
    void validateExpenseAmountConsistencyRejectsMismatchedParticipantTotalWhenItemsDoNotHaveParticipants() {
        assertThatThrownBy(() -> validateExpenseAmountConsistency(
                15000,
                List.of(itemDto("item1", 15000)),
                List.of(payerDto(1L, 15000)),
                List.of(participantDto(1L, 10000))
        )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("사용자 금액 합계");
    }

    @Test
    void validateExpenseAmountConsistencyRejectsMismatchedItemParticipantTotal() {
        ExpenseItemDto item = ExpenseItemDto.builder()
                .itemName("item1")
                .totalPrice(BigDecimal.valueOf(15000))
                .participants(List.of(
                        itemParticipantDto(1L, 5000),
                        itemParticipantDto(2L, 5000)
                ))
                .build();

        assertThatThrownBy(() -> validateExpenseAmountConsistency(
                15000,
                List.of(item),
                List.of(payerDto(1L, 15000)),
                List.of(participantDto(1L, 15000))
        )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("사용자별 금액 합계");
    }

    @Test
    void validateExpenseAmountConsistencyAllowsParticipantTotalToBeRecalculatedFromItems() {
        ExpenseItemDto item = ExpenseItemDto.builder()
                .itemName("item1")
                .totalPrice(BigDecimal.valueOf(15000))
                .participants(List.of(
                        itemParticipantDto(1L, 7000),
                        itemParticipantDto(2L, 8000)
                ))
                .build();

        assertThatCode(() -> validateExpenseAmountConsistency(
                15000,
                List.of(item),
                List.of(payerDto(1L, 15000)),
                List.of(participantDto(1L, 1))
        )).doesNotThrowAnyException();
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

    private void validateExpenseAmountConsistency(
            int totalAmount,
            List<ExpenseItemDto> items,
            List<ExpensePayerDto> payers,
            List<ExpenseParticipantDto> participants
    ) {
        ReflectionTestUtils.invokeMethod(
                expenseService,
                "validateExpenseAmountConsistency",
                BigDecimal.valueOf(totalAmount),
                items,
                payers,
                participants
        );
    }

    private ExpenseItemDto itemDto(String itemName, int totalPrice) {
        return ExpenseItemDto.builder()
                .itemName(itemName)
                .totalPrice(BigDecimal.valueOf(totalPrice))
                .build();
    }

    private ExpensePayerDto payerDto(Long memberId, int amount) {
        return ExpensePayerDto.builder()
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }

    private ExpenseParticipantDto participantDto(Long memberId, int amount) {
        return ExpenseParticipantDto.builder()
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }

    private ItemParticipantDto itemParticipantDto(Long memberId, int amount) {
        return ItemParticipantDto.builder()
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }
}
