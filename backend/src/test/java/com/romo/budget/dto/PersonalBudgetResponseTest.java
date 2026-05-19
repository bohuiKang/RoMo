package com.romo.budget.dto;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class PersonalBudgetResponseTest {

    @Test
    void roundsTotalSpentToWon() {
        PersonalBudgetResponse response = PersonalBudgetResponse.of(
                new BigDecimal("10000"),
                new BigDecimal("2999.992"),
                "KRW"
        );

        assertThat(response.getTotalSpent()).isEqualByComparingTo("3000");
        assertThat(response.getRemainingBudget()).isEqualByComparingTo("7000");
    }
}
