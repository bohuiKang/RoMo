import type { ExpenseFormState } from "@/types/expense";

/**
 * 지출 등록 화면에서 임시로 사용할 플랜 멤버 mock 데이터입니다.
 *
 * 나중에는 GET /api/plans/{planId}/members 응답으로 교체하면 됩니다.
 * 현재는 API 연결 전 화면 동작을 확인하기 위한 데이터입니다.
 */
export const mockExpenseMembers = [
  {
    memberId: 1,
    username: "나",
    profileImageUrl: null,
    owner: true,
  },
  {
    memberId: 2,
    username: "철수",
    profileImageUrl: null,
    owner: false,
  },
  {
    memberId: 3,
    username: "영희",
    profileImageUrl: null,
    owner: false,
  },
  {
    memberId: 4,
    username: "민지",
    profileImageUrl: null,
    owner: false,
  },
];

/**
 * datetime-local input에서 사용할 수 있는 현재 날짜/시간 문자열을 만듭니다.
 *
 * input type="datetime-local"은 ISO 문자열 전체가 아니라
 * YYYY-MM-DDTHH:mm 형태를 기대하므로 초/밀리초/타임존 정보는 제거합니다.
 */
export function getCurrentDateTimeLocal() {
  const now = new Date();

  /**
   * 한국 시간 기준으로 보정하기 위해 timezone offset을 제거합니다.
   * 이렇게 하면 브라우저의 현재 로컬 시간이 datetime-local에 자연스럽게 들어갑니다.
   */
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);

  return localDate.toISOString().slice(0, 16);
}

/**
 * 지출 등록 화면의 초기 폼 상태를 생성합니다.
 *
 * planId는 URL의 /plans/[planId] 값에서 받아와 주입합니다.
 * 아직 사용자가 입력하지 않은 값은 빈 문자열 또는 빈 배열로 둡니다.
 */
export function createInitialExpenseForm(planId: number): ExpenseFormState {
  return {
    planId,
    title: "",
    category: "",
    totalAmount: "",
    totalDiscountAmount: 0,
    discountDistributionType: "RATIO",
    participantDiscountAmounts: {},
    currency: "KRW",
    exchangeRate: 1,
    expenseType: "SHARED",
    expenseDate: getCurrentDateTimeLocal(),

    receiptUrl: undefined,
    receiptKey: undefined,
    ocrJobId: undefined,
    sttJobId: undefined,

    locationName: "",
    locationNameTranslated: undefined,
    latitude: undefined,
    longitude: undefined,

    payers: [],
    participants: [],
    items: [],
    isSettled: false,
  };
}
