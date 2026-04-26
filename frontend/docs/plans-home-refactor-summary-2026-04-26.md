# Plans Home 정리 내역 (2026-04-26)

## 1. 작업 목적

- Figma 기반 임시 구현을 정리하고, `/plans` 메인 화면을 API 응답 구조(Swagger) 기준으로 맞춤.
- 화면 구조는 유지하면서 타입/목데이터/카드 표시 로직을 분리.
- `AppShell` 위치는 변경하지 않음.

## 2. 반영 범위

### 로고 영역

- `src/components/layout/AppLogo.tsx` 추가
  - `next/image` 사용
  - 로고 경로: `src="/romo_logo.svg"`
  - 크기: `width={116}`, `height={39}`
  - 문구: `정산은 쉽게 기록은 오래`
- `src/view/PlansHomeView.tsx`
  - 임시 `RomoLogo` 제거
  - `<AppLogo />` 사용으로 교체

### Plans 화면 구조 정리

- `src/types/plan.ts`를 Swagger 기준 타입으로 정리
  - `PlanType = "TRAVEL" | "DAY_PROMISE" | "MEETING"`
  - `PlanStatus = "ACTIVE" | "CLOSED"`
  - `PlanSummaryResponse`
  - `ApiResponse<T>`
  - `GetPlansResponse = ApiResponse<PlanSummaryResponse[]>`

- `src/mocks/plan.mock.ts` 추가
  - `mockPlans: PlanSummaryResponse[]`
  - 카드 썸네일은 public 경로 사용:
    - `/images/plans/sample-trip.jpg`
    - `/images/plans/sample-group.jpg`
    - `/images/plans/sample-party.jpg`
  - Figma MCP asset URL 제거

- `src/components/plan/PlanCard.tsx` 수정
  - props 타입을 `PlanSummaryResponse`로 변경
  - 화면 표시값 내부 계산:
    - 링크 id: `plan.planId`
    - 이미지: `plan.thumbnail ?? "/images/plans/sample-trip.jpg"`
    - 금액: ``${plan.totalSpent.toLocaleString()}원``
    - 날짜 라벨: `planStart`, `planEnd` 기반 계산 (`YY.MM.DD`)
  - Swagger 응답에 멤버 정보가 없어서, 임시 멤버 표시 유지 + `TODO` 주석 추가
  - `PlanSummaryResponse`에 members 관련 필드 추가하지 않음

- `src/view/PlansHomeView.tsx` 수정
  - 로컬 `plans` 선언 제거
  - `mockPlans` import 사용
  - 리스트 렌더링 키: `plan.planId`
  - 추가하기 버튼: 인라인 클래스 제거, 공통 `Button` 컴포넌트 사용

### 하단 내비게이션

- `src/components/layout/BottomNav.tsx`
  - 통계 링크: `/plans` -> `/statistics`

- `src/app/statistics/page.tsx` 추가
  - `PlaceholderPage` 기반 페이지 추가
  - `/statistics` 진입 시 404 방지

## 3. 검증

- 실행 명령어: `npm.cmd run lint` (`frontend` 경로)
- 결과: 통과

## 4. 참고 사항

- 현재 카드 이미지 경로(`/images/plans/...`)는 실제 파일이 `public/images/plans`에 있어야 정상 표시됨.
- 이번 작업에서는 실제 API 연결 없이 mock 데이터 기반 UI를 유지함.
