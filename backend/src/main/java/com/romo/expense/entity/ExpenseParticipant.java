package com.romo.expense.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

@Entity
public class ExpenseParticipant {
    @Id
    private Long id;
}
