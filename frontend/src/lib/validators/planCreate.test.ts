import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getPlanDateErrors,
  hasPlanDateValidationError,
  mapPlanCreateError,
} from "./planCreate";

describe("planCreate date validation", () => {
  it("returns required message for empty travel dates", () => {
    const result = getPlanDateErrors("travel", "", "");
    assert.equal(result.startDateError, "시작일을 입력해 주세요.");
    assert.equal(result.endDateError, "종료일을 입력해 주세요.");
  });

  it("returns range message when start date is after end date", () => {
    const result = getPlanDateErrors("travel", "2026-05-02", "2026-05-01");
    assert.equal(result.startDateError, "");
    assert.equal(result.endDateError, "시작일은 종료일보다 앞서야 합니다.");
  });

  it("returns no date error for meeting with only start date", () => {
    const result = getPlanDateErrors("club", "2026-05-01", "");
    assert.equal(result.startDateError, "");
    assert.equal(result.endDateError, "");
  });

  it("marks invalid when range error exists", () => {
    assert.equal(hasPlanDateValidationError("other", "2026-05-02", "2026-05-01"), true);
  });
});

describe("planCreate error mapping", () => {
  it("maps generic invalid input message to user-friendly copy", () => {
    const message = mapPlanCreateError({ status: 400, message: "입력값이 올바르지 않습니다." });
    assert.equal(message, "날짜를 포함한 입력값을 확인해 주세요.");
  });

  it("keeps backend validation message when present", () => {
    const message = mapPlanCreateError({ status: 400, message: "planStart: 시작일은 필수입니다." });
    assert.equal(message, "planStart: 시작일은 필수입니다.");
  });
});

