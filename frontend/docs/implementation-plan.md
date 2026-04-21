# Frontend Implementation Plan

## 1. 진행 방향

Figma 디자인을 기준으로 모바일 우선 구조를 잡는다.

처음부터 모든 공통 컴포넌트를 만들지 않고, 확실히 반복되는 최소 세트부터 구성한다. 이후 주요 화면을 조립하면서 실제로 반복되는 패턴을 확인하고, 필요한 컴포넌트를 점진적으로 공통화한다.

## 2. 기본 원칙

- 모바일 웹앱 기준으로 우선 구현한다.
- `src/app`은 라우팅과 페이지 조립에 집중한다.
- 앱 레이아웃의 기본 구조는 `src/components/layout`에 둔다.
- 반복되는 범용 UI는 `src/components/ui`에 둔다.
- 화면 또는 도메인 의미가 강한 컴포넌트는 `src/components/plan`, `src/components/expense`, `src/components/receipt`, `src/components/settlement`에 둔다.
- API 호출, hook, mapper, domain model은 `src/features/*`에서 관리한다.
- 공통 유틸은 `src/lib`에 둔다.
- 전역 상태는 `src/stores`에 둔다.
- 반응형 보완은 모바일 기준 화면 흐름이 안정된 뒤 진행한다.

## 3. 1차 작업: 최소 공통 세트

### Design Tokens

- `src/app/globals.css`
  - primary color
  - background color
  - text color
  - muted color
  - radius
  - shadow
  - app max width
  - font base

### Layout

- `src/app/layout.tsx`
- `src/components/layout/AppShell.tsx`
- `src/components/layout/PageContainer.tsx`
- `src/components/layout/AppHeader.tsx`
- `src/components/layout/BottomActionBar.tsx`

### UI Components

- `src/components/ui/Button.tsx`
- `src/components/ui/Input.tsx`
- `src/components/ui/FormField.tsx`
- `src/components/ui/Card.tsx`
- `src/components/ui/Chip.tsx`
- `src/components/ui/Avatar.tsx`
- `src/components/ui/AvatarStack.tsx`

## 4. 2차 작업: 주요 화면 조립

우선 정적 화면으로 조립한 뒤, spacing, 화면 구성, 컴포넌트 경계가 적절한지 확인한다.

- Intro
- Login
- Signup
- PlanCreate
- Main 또는 PlanList

주요 화면을 조립한 뒤 실제 반복 패턴을 다시 확인하고, 필요한 경우 공통 컴포넌트를 추가한다.

## 5. 3차 작업: 추가 공통 컴포넌트 확장

화면 조립 중 실제 반복이 확인되면 추가한다.

- `BottomNav`
- `Tabs`
- `BottomSheet`
- `Switch`
- `SocialLoginButton`

## 6. 4차 작업: 도메인 컴포넌트 확장

### Plan

- `PlanCard`
- `PlanTypeCard`
- `PlanStepHeader`
- `PlanBudgetSummary`

### Expense

- `ExpenseCard`
- `ExpenseList`
- `CategorySelector`
- `ParticipantSelector`
- `ExpenseItemEditor`
- `ReceiptScanButton`

### Receipt

- `ReceiptPreview`
- `ReceiptReviewSheet`

### Settlement

- `SettlementTransferCard`
- `CategorySpendingChart`
- `MemberSpendingChart`

## 7. 5차 작업: 화면 구현 확대

- Main
- PlanDetail
- ExpenseForm
- ReceiptReview
- Settlement
- MyPage
- Statistics

## 8. 6차 작업: API 연결

화면 구조가 잡힌 뒤 API 스펙에 맞춰 연결한다.

### Auth

- 로그인
- 회원가입
- OAuth 로그인 이후 사용자명 입력
- 로그인 상태 관리

### Plan

- 플랜 목록 조회
- 플랜 생성
- 플랜 상세 조회
- 멤버 추가

### Expense

- 지출 등록
- 영수증 OCR 결과 확인
- 지출 상세 항목 입력
- 지출 목록 조회

### Settlement

- 정산 결과 조회
- 송금 정보 복사
- 공유 플로우 연결

## 9. 검증 기준

- `npm run lint` 통과
- 모바일 폭 기준 주요 화면 깨짐 없음
- 공통 컴포넌트가 과도한 props를 요구하지 않음
- API 연결 전에도 정적 화면으로 주요 흐름 확인 가능
- 빈 상태, 로딩, 에러 상태를 이후 API 연결 단계에서 반영 가능
