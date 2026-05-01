# 공금 설정 기능 오픈 시 제거 가이드

현재 공금 설정 기능은 프론트 UX에서만 숨겨져 있습니다.

플래그 위치:

```ts
// frontend/src/lib/features.ts
export const ENABLE_SHARED_BUDGET_SETTING = false;
```

나중에 공금 설정 기능을 항상 오픈할 때는 `ENABLE_SHARED_BUDGET_SETTING`으로 검색해서 아래처럼 조건부 렌더링을 제거하면 됩니다.

## 1. `frontend/src/components/plan/create/PlanSettingsForm.tsx`

플랜 생성 4단계에서 공금 사용 설정 UI를 다시 항상 보이게 합니다.

현재:

```tsx
{ENABLE_SHARED_BUDGET_SETTING && (
  <PlanSettingRow
    title="공금 사용"
    description="공동 자금을 별도 관리"
    checked={useSharedFund}
    onCheckedChange={onUseSharedFundChange}
  />
)}

{ENABLE_SHARED_BUDGET_SETTING && useSharedFund && (
  <div className="flex flex-col gap-4 border-t border-border px-5 py-4">
    ...
  </div>
)}
```

오픈 시:

```tsx
<PlanSettingRow
  title="공금 사용"
  description="공동 자금을 별도 관리"
  checked={useSharedFund}
  onCheckedChange={onUseSharedFundChange}
/>

{useSharedFund && (
  <div className="flex flex-col gap-4 border-t border-border px-5 py-4">
    ...
  </div>
)}
```

그리고 import 제거:

```ts
import { ENABLE_SHARED_BUDGET_SETTING } from "@/lib/features";
```

## 2. `frontend/src/components/plan/PlanMenuSheet.tsx`

플랜 내부 메뉴에서 공금 관리 메뉴를 다시 항상 보이게 합니다.

현재:

```tsx
{ENABLE_SHARED_BUDGET_SETTING && isOwner && (
  <button
    type="button"
    onClick={handleBudgetClick}
    ...
  >
    ...
  </button>
)}
```

오픈 시:

```tsx
{isOwner && (
  <button
    type="button"
    onClick={handleBudgetClick}
    ...
  >
    ...
  </button>
)}
```

`handleBudgetClick`의 early return도 제거합니다.

현재:

```ts
function handleBudgetClick() {
  if (!ENABLE_SHARED_BUDGET_SETTING) {
    return;
  }

  if (!sharedBudgetEnabled) {
    setBudgetSetupConfirmOpen(true);
    return;
  }

  ...
}
```

오픈 시:

```ts
function handleBudgetClick() {
  if (!sharedBudgetEnabled) {
    setBudgetSetupConfirmOpen(true);
    return;
  }

  ...
}
```

그리고 import 제거:

```ts
import { ENABLE_SHARED_BUDGET_SETTING } from "@/lib/features";
```

## 3. `frontend/src/view/BudgetView.tsx`

공금 관리 URL 직접 접근 차단을 제거합니다.

현재:

```ts
useEffect(() => {
  if (!isValidId) {
    return;
  }

  if (!ENABLE_SHARED_BUDGET_SETTING) {
    router.replace(`/plans/${planId}`);
    return;
  }

  ...
}, [isValidId, planId, router]);
```

오픈 시:

```ts
useEffect(() => {
  if (!isValidId) {
    return;
  }

  ...
}, [isValidId, planId]);
```

아래 return guard도 제거합니다.

현재:

```ts
if (!ENABLE_SHARED_BUDGET_SETTING) {
  return null;
}

return (
  ...
);
```

오픈 시:

```ts
return (
  ...
);
```

그리고 import 제거:

```ts
import { ENABLE_SHARED_BUDGET_SETTING } from "@/lib/features";
```

## 4. `frontend/src/lib/features.ts`

다른 기능 플래그가 없다면 파일 자체를 삭제해도 됩니다.

만약 당장 조건 제거까지 하기 어렵다면 임시로 아래처럼 바꿔도 됩니다.

```ts
export const ENABLE_SHARED_BUDGET_SETTING = true;
```

하지만 공금 설정을 앞으로 항상 활성화할 계획이면 최종적으로는 조건부 렌더링과 이 플래그 파일을 제거하는 편이 더 깔끔합니다.

## 확인 방법

수정 후 아래 명령으로 확인합니다.

```bash
npm.cmd run lint
```

확인할 화면:

- 플랜 생성 4단계에서 `공금 사용` 설정이 보이는지
- 플랜 내부 메뉴에서 `공금 관리` 메뉴가 보이는지
- `/plans/{planId}/budget` URL 직접 접근이 가능한지
