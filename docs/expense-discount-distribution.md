# 지출 할인금액 배분 구현 정리

## 배경

지출에는 두 종류의 금액 기준이 함께 존재한다.

- 항목별 참여자 금액: 세부 항목의 할인 전 부담액을 기준으로 계산한다.
- 지출 참여자 금액: 정산에서 사용하는 최종 부담액이다.

전체 할인금액이 있는 경우 항목별 참여자 금액을 그대로 `expense.participants`에 저장하면 할인 전 금액이 정산에 반영된다. 따라서 전체 할인금액을 사람별로 배분한 뒤, 할인 적용 후 최종 부담액을 `expense.participants`에 저장한다.

## 화면 동작

### 지출 추가

- `전체 할인 금액` 아래에 `세부 할인 내역 보기` 버튼을 둔다.
- 기본 상태는 접힘이다.
- 버튼을 열면 기본으로 `비율 적용` 방식이 적용된다.
- 사람별 할인금액을 `A -200원`, `B -300원`처럼 표시한다.
- `비율 적용`, `1/N 적용` 버튼을 제공한다.
- 사람별 할인금액 input을 직접 수정하면 배분 방식은 `CUSTOM`으로 전환된다.
- 지출 추가 화면에서는 최종 정산 요약을 보여주지 않는다. 최종 정산 요약은 지출 조회 화면에서 다룬다.

### 지출 조회/수정

- `총 할인금액` 아래에 세부 할인 내역을 표시한다.
- 조회 화면에서는 기본으로 펼친 상태다.
- `세부 할인 내역 닫기`를 누르면 토글로 접힌다.
- 수정 모드에서는 지출 추가와 동일하게 `비율 적용`, `1/N 적용`, 직접 수정이 가능하다.

## 프론트 상태와 요청 payload

프론트 폼 상태에 다음 값을 추가했다.

```ts
discountDistributionType: "RATIO" | "EQUAL" | "CUSTOM";
participantDiscountAmounts: Record<number, string>;
```

API 요청에는 다음 필드를 포함한다.

```ts
discountDistributionType?: "RATIO" | "EQUAL" | "CUSTOM";
participantDiscounts?: {
  memberId: number;
  discountAmount: number;
}[];
```

`participantDiscountAmounts`는 화면 input 상태이고, 요청을 만들 때 `participantDiscounts` 배열로 변환한다.

## 계산 로직

### 공통 기준

1. 항목별 참여자 금액을 먼저 합산한다.
2. 이 합계는 할인 전 부담액이다.
3. 전체 할인금액을 선택된 방식으로 사람별 배분한다.
4. 최종 부담액은 `할인 전 부담액 - 사람별 할인액`이다.
5. 최종 부담액을 `expense.participants`로 저장한다.

예시:

```text
A 할인 전 부담액: 8,000원
B 할인 전 부담액: 12,000원
전체 할인금액: 2,000원

비율 적용:
A 할인액: 800원
B 할인액: 1,200원

최종 부담액:
A 7,200원
B 10,800원
```

### RATIO

사람별 할인 전 부담액 비율대로 전체 할인금액을 나눈다.

```text
사람별 할인액 = 전체 할인금액 * 개인 할인 전 부담액 / 전체 할인 전 부담액
```

원 단위 정산을 위해 먼저 내림 처리하고, 남은 1원 단위 잔여액은 기존 금액 분배 규칙처럼 뒤쪽 참여자부터 보정한다.

### EQUAL

할인 전 부담액이 있는 참여자에게 전체 할인금액을 1/N로 나눈다.

```text
사람별 할인액 = 전체 할인금액 / 부담 참여자 수
```

나눠 떨어지지 않는 잔여 원 단위는 마지막 참여자에게 붙인다.

### CUSTOM

프론트에서 사용자가 직접 입력한 사람별 할인금액을 백엔드가 검증한 뒤 적용한다.

검증 규칙:

- 사람별 할인금액 합계는 `totalDiscountAmount`와 같아야 한다.
- 할인금액이 지정된 멤버는 지출 참여자에 포함되어야 한다.
- 각 사람의 할인금액은 그 사람의 할인 전 부담액보다 클 수 없다.

## 백엔드 역할

백엔드는 최종 원장 역할을 한다. 프론트 계산값을 신뢰만 하지 않고, 저장 직전에 다시 계산하거나 검증한다.

- `RATIO`: 백엔드에서 비율 배분 계산
- `EQUAL`: 백엔드에서 1/N 배분 계산
- `CUSTOM`: 프론트에서 보낸 사람별 할인금액 검증 후 적용

정산은 `expense.payers`의 결제금액과 `expense.participants`의 최종 부담액을 상계한다. 따라서 `expense.participants`에는 반드시 할인 적용 후 금액이 저장되어야 한다.

## 관련 파일

- `backend/src/main/java/com/romo/expense/service/ExpenseService.java`
- `backend/src/main/java/com/romo/expense/dto/DiscountDistributionType.java`
- `backend/src/main/java/com/romo/expense/dto/ParticipantDiscountDto.java`
- `frontend/src/lib/expenseUtils.ts`
- `frontend/src/view/ExpenseCreateView.tsx`
- `frontend/src/view/ExpenseDetailView.tsx`
- `frontend/src/api/expense.mapper.ts`
- `frontend/src/types/expense.ts`

## 조회/수정 화면 복원

할인 배분 방식을 수정 화면에서 그대로 다시 보여주기 위해 계산 결과를 저장한다.

- `expenses.discount_distribution_type`: 저장 당시 선택한 할인 배분 방식
- `expense_participants.discount_amount`: 각 참여자에게 배분된 전체 할인금액

조회 응답은 다음 값을 포함한다.

```ts
discountDistributionType?: "RATIO" | "EQUAL" | "CUSTOM";
participantDiscounts?: {
  memberId: number;
  discountAmount: number;
}[];
```

수정 화면은 서버 응답의 `discountDistributionType`과 `participantDiscounts`를 초기 폼 상태로 사용한다.
따라서 저장 후 다시 수정 화면에 들어가도 이전에 적용된 비율/1/N/CUSTOM 방식과 사람별 할인금액을 확인할 수 있다.

기존 데이터처럼 할인 상세 저장값이 없는 경우에는 `discountDistributionType`은 `RATIO`, 참여자별 할인금액은 `0`으로 fallback 된다.
