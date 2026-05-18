import { getSafeDisplayErrorMessage } from "@/api/client";
import { mapBudgetValidationMessage } from "@/lib/validators/budget";

export type PlanType = "travel" | "daily" | "club" | "other";

export type PlanDateErrors = {
  startDateError: string;
  endDateError: string;
};

function isStartAfterEnd(startDate: string, endDate: string) {
  if (!startDate || !endDate) return false;
  return startDate > endDate;
}

// 플랜 유형별로 날짜 필수값/순서를 검증해 필드 에러 문구를 반환합니다.
export function getPlanDateErrors(
  planType: PlanType | null,
  startDate: string,
  endDate: string,
): PlanDateErrors {
  if (!planType) return { startDateError: "", endDateError: "" };

  const MIN_YEAR = 2000;
  const MAX_YEAR = 9999;

  const getYearError = (dateStr: string) => {
    if (!dateStr) return "";
    const year = parseInt(dateStr.split("-")[0], 10);
    if (year < MIN_YEAR) return `2000년 이후부터 가능합니다.`;
    if (year > MAX_YEAR) return `${MAX_YEAR}년 이하로 입력해 주세요.`;
    return "";
  };

  if (planType === "daily") {
    let startDateError = startDate ? "" : "약속 날짜를 입력해 주세요.";
    if (!startDateError) {
      startDateError = getYearError(startDate);
    }
    return {
      startDateError,
      endDateError: "",
    };
  }

  if (planType === "club") {
    let startDateError = startDate ? "" : "시작일을 입력해 주세요.";
    if (!startDateError) {
      startDateError = getYearError(startDate);
    }
    return {
      startDateError,
      endDateError: "",
    };
  }

  let startDateError = startDate ? "" : "시작일을 입력해 주세요.";
  let endDateError = endDate ? "" : "종료일을 입력해 주세요.";

  if (!startDateError) {
    startDateError = getYearError(startDate);
  }

  if (!endDateError) {
    endDateError = getYearError(endDate);
  }

  if (!startDateError && !endDateError && isStartAfterEnd(startDate, endDate)) {
    endDateError = "시작일은 종료일보다 앞서야 합니다.";
  }

  return { startDateError, endDateError };
}

export function hasPlanDateValidationError(
  planType: PlanType | null,
  startDate: string,
  endDate: string,
) {
  const { startDateError, endDateError } = getPlanDateErrors(planType, startDate, endDate);
  return Boolean(startDateError || endDateError);
}

export function mapPlanCreateError(error: unknown) {
  const isApi400 =
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    (error as { status?: unknown }).status === 400;

  if (isApi400) {
    const message = String((error as { message?: unknown }).message ?? "");
    // 플랜 생성 payload의 budgetAmount/ownerAmount/members[n].amount 오류는 화면용 문구로 치환합니다.
    return mapBudgetValidationMessage(message, "입력값을 다시 확인해 주세요.");
  }

  return getSafeDisplayErrorMessage(error, "플랜 생성 중 오류가 발생했습니다.");
}
