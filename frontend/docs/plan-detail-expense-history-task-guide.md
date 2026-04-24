# 방 상세 지출 이력 화면 구현 가이드

## 작업 범위

이 업무는 `/plans/[planId]`에서 보이는 방 상세 화면 중 지출 이력 탭 화면을 구현하는 작업입니다.

대상 Figma 화면:

- `396:3402` 방 상세 / 지출 이력 화면

현재 `/plans/[planId]` 라우트는 placeholder만 보여주고 있으므로, 이 라우트를 실제 방 상세 화면으로 교체합니다.

이 문서는 `396:3402` 화면 기준입니다. 통계/요약 탭의 상세 그래프 화면이 별도로 배정되어 있다면, 도넛 차트와 막대 그래프는 별도 컴포넌트로 분리해서 추가합니다.

## 화면 구성 요약

Figma 화면은 다음 영역으로 구성됩니다.

- 상단 대표 이미지
- 공금 또는 예산 요약 금액
- 개인 지출 요약 금액
- 멤버 아바타 목록
- 기록 추가 버튼
- 탭: 지출 이력 / 통계·요약
- 날짜별 지출 이력 리스트
- 지출 카드: 제목, 금액, 결제자, 참여자 아바타

## 파일 위치 그림

```text
frontend/
└─ src/
   ├─ app/
   │  └─ plans/
   │     └─ [planId]/
   │        └─ page.tsx
   │
   ├─ view/
   │  └─ PlanDetailView.tsx
   │
   └─ components/
      ├─ layout/
      │  ├─ AppShell.tsx
      │  ├─ AppHeader.tsx
      │  └─ PageContainer.tsx
      │
      ├─ ui/
      │  ├─ Avatar.tsx
      │  ├─ AvatarStack.tsx
      │  ├─ Button.tsx
      │  ├─ Card.tsx
      │  └─ Chip.tsx
      │
      └─ plan/
         ├─ PlanCard.tsx
         └─ detail/
            ├─ PlanDetailLayout.tsx
            ├─ PlanHeroImage.tsx
            ├─ PlanBudgetSummary.tsx
            ├─ PlanMemberSummary.tsx
            ├─ PlanDetailTabs.tsx
            ├─ ExpenseHistoryList.tsx
            ├─ ExpenseHistorySection.tsx
            └─ ExpenseHistoryCard.tsx
```

## 의존 관계

```mermaid
flowchart TD
  A["src/app/plans/[planId]/page.tsx"] --> B["src/view/PlanDetailView.tsx"]
  B --> C["PlanDetailLayout"]
  C --> D["공통 layout: AppShell, PageContainer"]
  C --> E["PlanHeroImage"]
  C --> F["PlanBudgetSummary"]
  C --> G["PlanMemberSummary"]
  C --> H["공통 ui: Button"]
  C --> I["PlanDetailTabs"]
  C --> J["현재 tab content"]
  J --> K["ExpenseHistoryList"]
  K --> L["ExpenseHistorySection[]"]
  L --> M["ExpenseHistoryCard[]"]
  F --> N["금액 요약 row"]
  G --> O["공통 ui: AvatarStack"]
  I --> P["전용 tab button"]
  M --> Q["공통 ui: Card, AvatarStack"]
```

## 구현 원칙

기존 공통 layout/ui를 먼저 사용합니다.

- layout: `AppShell`, `PageContainer`
- ui: `Button`, `Card`, `Avatar`, `AvatarStack`, `Chip`

방 상세 화면에서만 반복되는 UI는 `src/components/plan/detail` 아래에 전용 컴포넌트로 분리합니다.

공통 UI 기본 스타일은 함부로 바꾸지 않습니다. Figma와 맞지 않는 부분은 먼저 `className`으로 보정하고, 여러 화면에서 반복될 때만 공통 UI에 `variant`, `size`, `prop`을 추가합니다.

## 파일별 역할

### `src/app/plans/[planId]/page.tsx`

라우트 엔트리입니다. 상태나 UI를 많이 넣지 말고 `PlanDetailView`만 렌더링합니다.

예상 형태:

```tsx
import { PlanDetailView } from "@/view/PlanDetailView";

type PlanDetailPageProps = {
  params: Promise<{
    planId: string;
  }>;
};

export default async function PlanDetailPage({ params }: PlanDetailPageProps) {
  const { planId } = await params;

  return <PlanDetailView planId={planId} />;
}
```

Next.js 버전에 따라 `params` 타입 처리 방식은 프로젝트 설정에 맞춰 조정합니다.

### `src/view/PlanDetailView.tsx`

방 상세 화면의 메인 view입니다.

담당 상태:

- 현재 탭: `expense-history` 또는 `summary`
- 방 상세 mock data
- 지출 이력 mock data
- 멤버 mock data

UI 작업만 하는 경우 API 연결 없이 파일 내부 mock data로 화면을 구성합니다.

담당 동작:

- 기록 추가 버튼 클릭 시 `/plans/[planId]/expenses/new`로 이동
- 멤버 추가 버튼 또는 멤버 영역 클릭 시 추후 멤버 관리 화면으로 연결 가능
- 탭 클릭 시 지출 이력/통계 요약 영역 전환

### `src/components/plan/detail/PlanDetailLayout.tsx`

방 상세 화면의 공통 틀입니다.

포함할 것:

- `AppShell`
- `PageContainer` 또는 동일한 역할의 본문 wrapper
- 본문 padding
- 하단 영역 여백

Figma `396:3402`는 대표 이미지가 첫 화면 상단에 바로 보이는 구조이므로 `AppHeader`를 기본으로 넣지 않습니다. 뒤로가기/메뉴가 있는 다른 방 상세 상태를 구현할 때만 별도 header를 검토합니다.

### `src/components/plan/detail/PlanHeroImage.tsx`

방 대표 이미지를 보여주는 컴포넌트입니다.

props 예시:

```ts
type PlanHeroImageProps = {
  imageUrl: string;
  title: string;
};
```

구현 기준:

- Figma 기준 이미지 높이 약 `160px`
- 둥근 모서리
- `object-cover`
- 이미지가 없을 때 fallback 배경 필요

### `src/components/plan/detail/PlanBudgetSummary.tsx`

공금/개인 지출 같은 금액 요약 영역입니다.

Figma 화면에는 다음 금액 블록이 보입니다.

- 공금: `2,370,000/3,000,000`
- 개인 지출: `237,000/2,000,000`

props 예시:

```ts
type PlanBudgetSummaryItem = {
  label: string;
  value: string;
};

type PlanBudgetSummaryProps = {
  items: PlanBudgetSummaryItem[];
};
```

구현 기준:

- label은 작은 muted 텍스트
- value는 큰 bold 텍스트
- 숫자 단위와 slash 표기 간격이 Figma와 맞는지 확인

### `src/components/plan/detail/PlanMemberSummary.tsx`

멤버 라벨과 아바타 목록, 추가 버튼을 보여주는 컴포넌트입니다.

사용할 공통 UI:

- `AvatarStack`
- 필요 시 `Button`

props 예시:

```ts
type PlanMemberSummaryProps = {
  members: {
    id: string;
    name: string;
    imageUrl?: string;
  }[];
  onAddMember?: () => void;
};
```

구현 기준:

- 왼쪽에 `멤버`
- 오른쪽에 아바타 stack
- 마지막에 멤버 추가 아이콘 버튼

### `src/components/plan/detail/PlanDetailTabs.tsx`

지출 이력 / 통계·요약 탭입니다.

props 예시:

```ts
type PlanDetailTab = "expense-history" | "summary";

type PlanDetailTabsProps = {
  activeTab: PlanDetailTab;
  onTabChange: (tab: PlanDetailTab) => void;
};
```

구현 기준:

- 두 탭이 같은 너비를 가짐
- active 탭은 흰색 또는 강조 배경
- inactive 탭은 muted 계열

통계/요약 탭 내용이 이번 업무 범위가 아니라면, 탭 버튼만 구현하고 summary 영역은 placeholder 또는 빈 상태로 둡니다.

### `src/components/plan/detail/ExpenseHistoryList.tsx`

날짜별 지출 이력 전체 리스트입니다.

props 예시:

```ts
type ExpenseHistoryListProps = {
  sections: ExpenseHistorySectionData[];
};
```

역할:

- 날짜별 section을 반복 렌더링
- 각 section은 `ExpenseHistorySection`으로 위임

### `src/components/plan/detail/ExpenseHistorySection.tsx`

하루 단위 지출 묶음입니다.

예시:

- `4월 11일 (토)`
- `4월 10일 (금)`

props 예시:

```ts
type ExpenseHistorySectionProps = {
  dateLabel: string;
  expenses: ExpenseHistoryItem[];
};
```

역할:

- 날짜 라벨 표시
- `ExpenseHistoryCard` 반복 렌더링

### `src/components/plan/detail/ExpenseHistoryCard.tsx`

지출 카드 하나입니다.

Figma 예시:

- `GS25` / `32,000원`
- `제주공항 렌트카` / `120,000원`
- `흑돼지 맛집` / `85,000원`

props 예시:

```ts
type ExpenseHistoryCardProps = {
  title: string;
  amount: string;
  payers: {
    id: string;
    name: string;
    imageUrl?: string;
  }[];
  participants: {
    id: string;
    name: string;
    imageUrl?: string;
  }[];
};
```

사용할 공통 UI:

- `Card`
- `AvatarStack`

구현 기준:

- 카드 상단: 제목 왼쪽, 금액 오른쪽
- 카드 하단: 결제자 표시, 참여자 아바타 오른쪽
- 반복되는 아바타 스타일은 `AvatarStack`에 `className`으로 보정

## mock data 위치

UI 작업만 하는 경우 우선 `PlanDetailView.tsx` 내부에 mock data를 둬도 됩니다.

단, 데이터가 길어지면 다음 파일로 분리합니다.

```text
src/view/PlanDetailView.tsx
src/components/plan/detail/*
```

또는 추후 API 연결을 고려해 다음 위치를 사용할 수 있습니다.

```text
src/types/plan.ts
src/api/planapi.ts
```

이번 업무가 UI만이라면 `api` 파일은 만들지 않아도 됩니다.

## 구현 순서

1. `src/components/plan/detail` 폴더 생성
2. `PlanDetailLayout` 작성
3. `PlanHeroImage` 작성
4. `PlanBudgetSummary` 작성
5. `PlanMemberSummary` 작성
6. `PlanDetailTabs` 작성
7. `ExpenseHistoryCard` 작성
8. `ExpenseHistorySection`, `ExpenseHistoryList` 작성
9. `src/view/PlanDetailView.tsx`에서 mock data와 상태 연결
10. `src/app/plans/[planId]/page.tsx`에서 `PlanDetailView` 렌더링
11. `/plans/trip-2026` 같은 임시 경로로 Figma와 비교

## 프론트엔드 설치

처음 작업하는 경우 `frontend` 폴더에서 의존성을 설치합니다.

```bash
cd C:\workspace\0.last\S14P31F204\frontend
npm install
```

이미 `node_modules`가 있고 `package-lock.json` 기준으로 정확히 맞추고 싶다면 다음 명령을 사용할 수 있습니다.

```bash
npm ci
```

일반 개발 중에는 `npm install`을 사용하고, CI나 깨끗한 재설치가 필요한 경우 `npm ci`를 사용합니다.

## 화면 흐름

```text
/plans/[planId]
  ├─ 대표 이미지
  ├─ 금액 요약
  │  ├─ 공금
  │  └─ 개인 지출
  ├─ 멤버
  │  ├─ 멤버 아바타
  │  └─ 추가 버튼
  ├─ 기록 추가 버튼
  ├─ 탭
  │  ├─ 지출 이력
  │  └─ 통계/요약
  └─ 지출 이력 리스트
     ├─ 4월 11일 (토)
     │  └─ GS25
     └─ 4월 10일 (금)
        ├─ 제주공항 렌트카
        └─ 흑돼지 맛집
```

## Docker 실행 명령어

레포지토리 루트에서 실행합니다.

```bash
cd C:\workspace\0.last\S14P31F204
```

### UI 작업만 확인하는 경우

API 연동 없이 `/plans/[planId]` 화면의 레이아웃과 탭 상태만 확인하는 경우입니다.

이 경우 백엔드, DB, Redis를 띄울 필요가 없습니다. 프론트엔드 서비스만 실행합니다.

```bash
docker compose up -d --build frontend
```

프론트엔드 로그 확인:

```bash
docker compose logs -f frontend
```

프론트엔드 상태 확인:

```bash
docker compose ps frontend
```

브라우저 접속 예시:

```text
http://localhost:3000/plans/trip-2026
```

프론트엔드만 중지:

```bash
docker compose stop frontend
```

### 백엔드 API 연결까지 확인하는 경우

방 상세 조회 API, 지출 이력 조회 API, 멤버 조회 API까지 연결하는 경우입니다.

이 경우 프론트엔드와 백엔드뿐 아니라 백엔드가 의존하는 DB/Redis도 함께 실행해야 합니다.

```bash
docker compose up -d --build postgres redis backend frontend
```

로그 확인:

```bash
docker compose logs -f backend frontend
```

상태 확인:

```bash
docker compose ps postgres redis backend frontend
```

브라우저 접속 예시:

```text
http://localhost:3000/plans/trip-2026
```

API가 프론트에서 상대 경로로 호출되도록 구현되어 있다면 예시는 다음과 같습니다.

```ts
fetch("/api/plans/trip-2026");
fetch("/api/plans/trip-2026/expenses");
```

단, 현재 compose에서 nginx까지 함께 띄우지 않는 경우 `/api` 프록시가 동작하지 않을 수 있습니다. 이때는 프로젝트의 API client 설정 또는 Next.js rewrites 설정에 맞춰 확인해야 합니다.

전체 로컬 통합 환경을 nginx까지 포함해서 확인하는 경우:

```bash
docker compose up -d --build postgres redis backend frontend nginx
```

nginx 포함 접속:

```text
http://localhost/plans/trip-2026
```

관련 서비스 중지:

```bash
docker compose stop nginx frontend backend postgres redis
```

### 단독 Docker 실행

Compose를 쓰지 않고 프론트엔드 이미지만 단독으로 확인하는 경우입니다. UI 확인 용도에만 적합합니다.

이미지 빌드:

```bash
docker build -t romo-frontend:local ./frontend
```

컨테이너 실행:

```bash
docker run --rm --name romo-frontend -p 3000:3000 romo-frontend:local
```

## 로컬 개발 실행 명령어

Docker가 아니라 Next.js 개발 서버로 확인할 때는 `frontend` 폴더에서 실행합니다.

```bash
cd C:\workspace\0.last\S14P31F204\frontend
npm install
npm run dev
```

브라우저 접속 예시:

```text
http://localhost:3000/plans/trip-2026
```

## 담당자에게 전달할 핵심 문장

```text
이 업무는 /plans/[planId] 방 상세 지출 이력 화면 구현입니다.

src/app/plans/[planId]/page.tsx는 라우트 엔트리로만 두고, 실제 화면 상태와 mock data는 src/view/PlanDetailView.tsx에서 관리해주세요.

방 상세 전용 컴포넌트는 src/components/plan/detail 아래에 작성해주세요.

기존 공통 layout/ui(AppShell, AppHeader, PageContainer, Button, Card, AvatarStack)를 우선 사용하고, 방 상세 화면에서만 반복되는 UI는 plan/detail 전용 컴포넌트로 분리해주세요.

이번 업무가 UI 작업만이라면 백엔드 API 연결은 제외하고, mock data로 /plans/trip-2026 화면을 Figma와 맞춰주세요.

공통 UI 기본 스타일은 직접 바꾸지 말고, 필요한 경우 className 보정 또는 variant 추가로 처리해주세요.
```
