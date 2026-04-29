package com.romo.expense.service;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import java.util.concurrent.Executor;

@Service
public class ExpensePostCommitTaskExecutor {

    private final Executor executor;

    public ExpensePostCommitTaskExecutor(@Qualifier("expensePostCommitExecutor") Executor executor) {
        this.executor = executor;
    }

    public void execute(Runnable task) {
        executor.execute(task);
    }
}
