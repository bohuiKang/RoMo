# Frontend Implementation Plan

## 1. 진행 방향

Figma 디자인을 기준으로 모바일 우선 구조를 잡는다.

처음부터 모든 공통 컴포넌트를 만들지 않고, 확실히 반복되는 최소 세트부터 구성한다. 이후 주요 화면을 조립하면서 실제로 반복되는 패턴을 확인하고, 필요한 컴포넌트를 점진적으로 공통화한다.

UI는 먼저 빠르게 조립하되, 단순 정적 화면이 아니라 API 응답 형태를 반영한 mock 데이터 기반으로 개발한다. 이를 통해 화면 구조와 데이터 구조가 초기에 크게 어긋나지 않도록 한다.

백엔드 API 스펙이 확정되면 mock 데이터와 실제 응답 구조 차이를 mapper 계층에서 흡수하고, 필요 시 MSW(Mock Service Worker) 등을 도입해 프론트엔드와 백엔드 개발 의존성을 낮춘다.

## 2. 기본 원칙

- 모바일 웹앱 기준으로 우선 구현한다.
- `src/app`은 라우팅과 페이지 조립에 집중한다.
- 앱 레이아웃의 기본 구조는 `src/components/layout`에 둔다.
- 반복되는 범용 UI는 `src/components/ui`에 둔다.
- 화면 또는 도메인 의미가 강한 컴포넌트는 `src/components/plan`, `src/components/expense`, `src/components/receipt`, `src/components/settlement`에 둔다.
- API 호출, hook, mapper, domain model은 `src/features/*`에서 관리한다.
- 공통 유틸은 `src/lib`에 둔다.
- 전역 상태는 `src/stores`에 두되, 여러 화면에서 공통으로 참조되는 최소한의 클라이언트 상태만 관리한다.
- 서버에서 조회한 데이터는 우선 `src/features/*` 내부의 API 계층과 화면 단위 상태를 중심으로 관리한다.
- 페이지 내부에서만 사용하는 임시 상태는 가능한 한 해당 화면 내부에 둔다.
- 반응형 보완은 모바일 기준 화면 흐름이 안정된 뒤 진행한다.

## 3. 전역 상태 관리 기준

`src/stores`는 전역으로 반드시 공유되어야 하는 클라이언트 상태만 관리한다.

### store에 둘 수 있는 상태 예시

- 로그인 상태
- 현재 사용자 기본 정보
- URL로 표현되지 않는 전역 컨텍스트
- 전역 토스트 / 모달 / 바텀시트 열림 상태
- URL로 표현할 수 없는 앱 전역 UI 상태
- 디바이스 또는 브라우저 환경과 관련된 상태

### store에 바로 두지 않는 상태 예시

- 특정 페이지 안에서만 사용하는 입력값
- 서버에서 조회한 목록 / 상세 데이터
- 한 화면에서만 쓰는 탭, 정렬, 필터 상태
- 일시적인 폼 편집 상태
- 단순 표시용 UI 상태
- route param으로 표현 가능한 ID 값

현재 선택된 플랜 ID는 기본적으로 `/plans/[planId]`의 route param을 기준으로 관리한다. 여러 화면에서 route와 무관하게 공유해야 하는 경우에만 store에 둔다.

전역 네비게이션 상태는 가능한 한 현재 URL을 기준으로 계산한다. URL로 표현할 수 없는 drawer, sheet, overlay 같은 UI 상태만 store 후보로 본다.

전역 상태가 필요해 보이더라도, 먼저 로컬 상태 또는 화면 단위 상태로 구현한 뒤 실제로 2개 이상의 화면에서 반복적으로 공유가 필요한 경우에만 store로 승격한다.

## 4. 1차 작업: 최소 공통 세트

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

## 5. 2차 작업: 주요 화면 조립

우선 API 응답 형태를 반영한 mock 데이터 기반으로 화면을 조립한 뒤, spacing, 화면 구성, 컴포넌트 경계, props 구조가 적절한지 확인한다.

초기 단계에서는 완전한 API 연동보다 아래 항목에 집중한다.

- 화면 구조 검증
- mock 데이터 기반 흐름 확인
- 컴포넌트 props 형태 검증
- 공통 컴포넌트 후보 식별

대상 화면:

- Intro
- Login
- Signup
- PlanCreate
- Main 또는 PlanList

주요 화면을 조립한 뒤 실제 반복 패턴을 다시 확인하고, 필요한 경우 공통 컴포넌트를 추가한다.

## 6. 3차 작업: 추가 공통 컴포넌트 확장

화면 조립 중 실제 반복이 확인되면 추가한다.

- `BottomNav`
- `Tabs`
- `BottomSheet`
- `Switch`
- `SocialLoginButton`

이 단계에서는 "미리 만들어두기"보다 "실제로 두 번 이상 반복되는가"를 기준으로 공통화를 판단한다.

## 7. 4차 작업: 도메인 컴포넌트 확장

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

도메인 컴포넌트는 범용성보다 화면 의미와 사용 맥락을 우선한다.

공통 UI와 도메인 컴포넌트의 경계가 모호할 경우, 우선 도메인 컴포넌트로 두고 반복 범위가 넓어질 때 공통 컴포넌트로 승격한다.

## 8. 5차 작업: 화면 구현 확대

- Main
- PlanDetail
- ExpenseForm
- ReceiptReview
- Settlement
- MyPage
- Statistics

이 단계에서는 실제 사용자 흐름 기준으로 화면 간 연결을 확인한다.

중점 확인 항목:

- 생성 -> 조회 -> 수정 흐름 연결
- 버튼 위치와 액션 흐름 자연스러움
- 모바일 화면에서 주요 CTA 노출 여부
- 빈 상태 / 데이터 있음 / 예외 상황에서 화면 구조 유지 여부

## 9. 6차 작업: API 연결

화면 구조가 잡힌 뒤 API 스펙에 맞춰 연결한다.

API 연결 전에는 mock 데이터와 mapper를 통해 응답 필드 구조, null 가능성, 화면별 표시 조건을 먼저 검증한다.

백엔드 API 명세가 안정화되면 필요에 따라 MSW(Mock Service Worker) 또는 유사한 방식으로 모킹 계층을 도입해 프론트엔드와 백엔드 개발 의존성을 낮춘다.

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

## 10. mock 데이터 및 API 연동 원칙

초기 UI 개발 시 사용하는 mock 데이터는 실제 API 응답 구조와 최대한 유사하게 작성한다.

mock 데이터는 초기에는 각 feature 내부에 둔다.

예시:

- `src/features/auth/mock.ts`
- `src/features/plan/mock.ts`
- `src/features/member/mock.ts`
- `src/features/expense/mock.ts`
- `src/features/settlement/mock.ts`

원칙:

- mock 데이터 타입은 실제 도메인 타입과 최대한 가깝게 유지한다.
- 화면에서 직접 API 응답 원형을 소비하지 않고, 필요한 경우 mapper를 통해 화면용 형태로 변환한다.
- null 가능 필드, 빈 배열, 숫자 0, 권한 차이 등 예외 케이스를 mock 단계에서 함께 확인한다.
- 화면 컴포넌트는 가능한 한 "화면에 필요한 props"를 받고, API 응답 원형 객체에 직접 결합되지 않도록 한다.

필요 시 적용 가능한 방식:

- 초기 단계: 상수 mock 객체 사용
- API 스펙 확정 이후: MSW 도입 검토
- 스펙 변경 발생 시: mapper 계층 우선 수정

## 11. 검증 기준

- `npm run lint` 통과
- 모바일 폭 기준 주요 화면 깨짐 없음
- 공통 컴포넌트가 과도한 props를 요구하지 않음
- API 연결 전에도 mock 데이터 기반으로 주요 흐름 확인 가능
- mock 데이터 구조와 실제 API 응답 구조 차이를 mapper 계층에서 흡수할 수 있도록 설계한다.
- 빈 상태, 로딩, 에러 상태를 이후 API 연결 단계에서 반영 가능
- 페이지 전용 상태와 전역 상태의 경계가 문서 기준에 맞게 유지된다.
- 공통 컴포넌트와 도메인 컴포넌트의 책임이 과도하게 섞이지 않는다.

## 12. 최종 정리

이 계획의 핵심은 다음과 같다.

- 모바일 우선으로 빠르게 화면 구조를 만든다.
- 공통 컴포넌트는 처음부터 과하게 만들지 않는다.
- 전역 상태는 최소한으로만 관리한다.
- UI는 mock 데이터 기반으로 먼저 검증한다.
- API 연결은 화면 구조가 잡힌 뒤 진행하되, mapper와 모킹 전략으로 재작업 비용을 줄인다.

즉, "정적 UI를 먼저 만든다"가 아니라 "실제 데이터 구조를 염두에 둔 mock 기반 UI를 먼저 만든다"를 기준으로 진행한다.
