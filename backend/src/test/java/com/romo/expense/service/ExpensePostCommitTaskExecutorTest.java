package com.romo.expense.service;

import org.junit.jupiter.api.Test;

import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

class ExpensePostCommitTaskExecutorTest {

    @Test
    void executeDelegatesTaskToConfiguredExecutor() {
        Executor directExecutor = Runnable::run;
        ExpensePostCommitTaskExecutor taskExecutor = new ExpensePostCommitTaskExecutor(directExecutor);
        AtomicBoolean executed = new AtomicBoolean(false);

        taskExecutor.execute(() -> executed.set(true));

        assertThat(executed).isTrue();
    }
}
