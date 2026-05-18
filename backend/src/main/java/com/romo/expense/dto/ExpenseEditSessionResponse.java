package com.romo.expense.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class ExpenseEditSessionResponse {
    private boolean hasActiveEditor;
    private Long editingUserId;
    private String editingUsername;
    private LocalDateTime editingStartedAt;
    private String message;
}
