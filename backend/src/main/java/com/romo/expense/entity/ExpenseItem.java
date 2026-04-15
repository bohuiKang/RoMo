package com.romo.expense.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

@Entity
public class ExpenseItem {
    @Id
    private Long id;
}
