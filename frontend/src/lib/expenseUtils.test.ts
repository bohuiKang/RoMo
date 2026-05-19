import { describe, expect, it } from "vitest";

import {
  distributeDiscountEqually,
  distributeDiscountProportionally,
} from "./expenseUtils";

describe("discount distribution decimal scale", () => {
  it("distributes USD equal discount by cents", () => {
    // USD/EUR 계열은 decimalScale 2를 넘겨 센트 단위 할인 분배를 보존한다.
    const result = distributeDiscountEqually(
      [
        { memberId: 1, amount: 10 },
        { memberId: 2, amount: 10 },
      ],
      0.5,
      undefined,
      2,
    );

    expect(result).toEqual([
      { memberId: 1, amount: 0.25 },
      { memberId: 2, amount: 0.25 },
    ]);
  });

  it("keeps USD equal discount remainder in cents", () => {
    // 나누어떨어지지 않는 센트 잔여분은 기존 splitAmount 정책대로 owner에게 우선 배정한다.
    const result = distributeDiscountEqually(
      [
        { memberId: 1, amount: 10 },
        { memberId: 2, amount: 10 },
      ],
      0.05,
      1,
      2,
    );

    expect(result).toEqual([
      { memberId: 1, amount: 0.03 },
      { memberId: 2, amount: 0.02 },
    ]);
    expect(result.reduce((sum, item) => sum + item.amount, 0)).toBe(0.05);
  });

  it("keeps KRW equal discount in whole won", () => {
    // KRW는 decimalScale 0이므로 기존처럼 정수 원 단위로만 분배된다.
    const result = distributeDiscountEqually(
      [
        { memberId: 1, amount: 100 },
        { memberId: 2, amount: 100 },
      ],
      5,
      1,
      0,
    );

    expect(result).toEqual([
      { memberId: 1, amount: 3 },
      { memberId: 2, amount: 2 },
    ]);
  });

  it("distributes USD proportional discount by cents", () => {
    // 비례 할인도 최소 통화 단위 기준으로 계산해 0.01 단위 합계가 원 할인액과 일치해야 한다.
    const result = distributeDiscountProportionally(
      [
        { memberId: 1, amount: 0.1 },
        { memberId: 2, amount: 0.3 },
      ],
      0.05,
      1,
      2,
    );

    expect(result).toEqual([
      { memberId: 1, amount: 0.02 },
      { memberId: 2, amount: 0.03 },
    ]);
    expect(result.reduce((sum, item) => sum + item.amount, 0)).toBe(0.05);
  });
});
