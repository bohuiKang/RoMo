import { describe, expect, it } from "vitest";

import {
  INTEGER_AMOUNT_ERROR_MESSAGE,
  MAX_BUDGET_AMOUNT,
  MAX_BUDGET_ERROR_MESSAGE,
  mapBudgetValidationMessage,
  sanitizeBudgetAmountInput,
} from "./budget";

describe("sanitizeBudgetAmountInput", () => {
  it("rejects decimal input with a user-facing integer message", () => {
    const result = sanitizeBudgetAmountInput("123.45");

    expect(result.value).toBe("12345");
    expect(result.errorMessage).toBe(INTEGER_AMOUNT_ERROR_MESSAGE);
  });

  it("clamps oversized amounts and returns a user-facing size message", () => {
    const result = sanitizeBudgetAmountInput("999999999999999999999");

    expect(result.value).toBe(String(MAX_BUDGET_AMOUNT));
    expect(result.errorMessage).toBe(MAX_BUDGET_ERROR_MESSAGE);
  });
});

describe("mapBudgetValidationMessage", () => {
  it("maps budget field paths to user-facing labels", () => {
    expect(
      mapBudgetValidationMessage(
        "budgetAmount: budgetAmount는 정수만 허용됩니다.",
        "입력값을 다시 확인해 주세요.",
      ),
    ).toBe("예산 금액은 정수만 입력해 주세요.");

    expect(
      mapBudgetValidationMessage(
        "ownerAmount: ownerAmount는 정수만 허용됩니다.",
        "입력값을 다시 확인해 주세요.",
      ),
    ).toBe("방장 부담 금액은 정수만 입력해 주세요.");

    expect(
      mapBudgetValidationMessage(
        "members[0].amount: member amount는 정수만 허용됩니다.",
        "입력값을 다시 확인해 주세요.",
      ),
    ).toBe("멤버 부담 금액은 정수만 입력해 주세요.");
  });

  it("does not expose unknown field paths", () => {
    expect(
      mapBudgetValidationMessage(
        "planStart: 시작일은 필수입니다.",
        "입력값을 다시 확인해 주세요.",
      ),
    ).toBe("입력값을 다시 확인해 주세요.");
  });
});
