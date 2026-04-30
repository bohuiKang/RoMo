package com.romo.expense.dto;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "정산 유형")
public enum ExpenseSettlementType {
    MID("중간 정산"),
    FINAL("최종 정산");

    private final String label;

    ExpenseSettlementType(String label) {
        this.label = label;
    }

    @JsonValue
    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static ExpenseSettlementType fromValue(String value) {
        if (value == null) {
            return null;
        }
        switch (value) {
            case "중간 정산":
            case "MID":
                return MID;
            case "최종 정산":
            case "FINAL":
                return FINAL;
            default:
                throw new IllegalArgumentException("Unknown settlement type: " + value);
        }
    }
}
