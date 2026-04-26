# 2번 업무: 플랜 생성 플로우 구현 가이드

## 작업 범위

2번 업무는 `/plans/new`에서 보이는 플랜 생성 플로우 전체를 구현하는 작업입니다.

대상 Figma 화면은 다음 4개입니다.

- `294:178` 플랜 생성 플로우1 유형 선택
- `296:460` 플랜 생성 플로우2 기본 정보
- `296:591` 플랜 생성 플로우3 설정
- `317:2444` 플랜 생성 플로우3 설정 공금 설정시

현재 `/plans/new` 라우트는 placeholder만 보여주고 있으므로, 이 라우트를 실제 플랜 생성 화면으로 교체합니다.

## 파일 위치 그림

```text
frontend/
└─ src/
   ├─ app/
   │  └─ plans/
   │     └─ new/
   │        └─ page.tsx
   │
   ├─ view/
   │  └─ PlanCreateView.tsx
   │
   └─ components/
      ├─ layout/
      │  ├─ AppShell.tsx
      │  ├─ AppHeader.tsx
      │  └─ PageContainer.tsx
      │
      ├─ ui/
      │  ├─ Button.tsx
      │  ├─ Card.tsx
      │  ├─ FormField.tsx
      │  ├─ Input.tsx
      │  └─ Chip.tsx
      │
      └─ plan/
         ├─ PlanCard.tsx
         └─ create/
            ├─ PlanCreateLayout.tsx
            ├─ PlanCreateStepHeader.tsx
            ├─ PlanCreateProgress.tsx
            ├─ PlanTypeOptionCard.tsx
            ├─ PlanBasicInfoForm.tsx
            ├─ PlanSettingsForm.tsx
            └─ PlanSettingRow.tsx
```

## 의존 관계

```mermaid
flowchart TD
  A["src/app/plans/new/page.tsx"] --> B["src/view/PlanCreateView.tsx"]
  B --> C["PlanCreateLayout"]
  C --> D["공통 layout: AppShell, AppHeader, PageContainer"]
  C --> E["PlanCreateStepHeader"]
  E --> F["PlanCreateProgress"]
  C --> G["현재 step content"]
  G --> H["Step 1: PlanTypeOptionCard[]"]
  G --> I["Step 2: PlanBasicInfoForm"]
  G --> J["Step 3: PlanSettingsForm"]
  H --> K["lucide-react icons"]
  I --> L["공통 ui: FormField, Input"]
  J --> M["PlanSettingRow[]"]
  J --> N["공통 ui: Input"]
  M --> O["전용 토글 button"]
  C --> P["공통 ui: Button"]
```

## 구현 원칙

기존 공통 layout/ui를 먼저 사용합니다.

- layout: `AppShell`, `AppHeader`, `PageContainer`
- ui: `Button`, `Card`, `Input`, `FormField`, `Chip`

플랜 생성 플로우에서만 반복되는 UI는 `src/components/plan/create` 아래에 전용 컴포넌트로 분리합니다.

공통 UI 기본 스타일은 함부로 바꾸지 않습니다. Figma와 맞지 않는 부분이 있으면 먼저 `className` 보정으로 해결하고, 여러 화면에서 반복될 때만 공통 UI에 `variant`, `size`, `prop`을 추가합니다.

## 파일별 역할

### `src/app/plans/new/page.tsx`

라우트 엔트리입니다. 상태나 UI를 많이 넣지 말고 `PlanCreateView`만 렌더링합니다.

예상 형태:

```tsx
import { PlanCreateView } from "@/view/PlanCreateView";

export default function NewPlanPage() {
  return <PlanCreateView />;
}
```

### `src/view/PlanCreateView.tsx`

플랜 생성 플로우의 화면 상태를 관리하는 메인 view입니다.

담당 상태:

- 현재 단계: `1 | 2 | 3`
- 선택한 유형: 여행, 하루 약속, 동아리/모임, 기타
- 방 이름
- 시작일
- 종료일
- 공금 사용 여부
- 예산
- 개인 비용 허용 여부
- 편집 권한 여부

담당 동작:

- 다음 단계 이동
- 이전 단계 이동
- 방 만들기 버튼 처리
- 공금 사용 ON일 때 예산 입력 영역 표시

### `src/components/plan/create/PlanCreateLayout.tsx`

플랜 생성 화면의 공통 틀입니다.

포함할 것:

- `AppShell`
- 상단 뒤로가기 헤더
- 본문 영역
- 하단 CTA 버튼 영역

이 컴포넌트는 단계별 내용은 직접 알지 않도록 만들고, `children`, `footer` 같은 prop으로 내용을 받는 형태가 좋습니다.

### `src/components/plan/create/PlanCreateStepHeader.tsx`

각 단계 상단의 제목/설명/진행바 영역입니다.

props 예시:

```ts
type PlanCreateStepHeaderProps = {
  currentStep: 1 | 2 | 3;
  title: string;
  description: string;
};
```

Figma 매핑:

- 1단계: `유형 선택`, `어떤 용도로 사용하시나요?`
- 2단계: `기본 정보`, `방의 이름과 기간을 입력해주세요`
- 3단계: `설정`, `정산 방식을 설정해주세요`

### `src/components/plan/create/PlanCreateProgress.tsx`

3단계 진행 바입니다.

props 예시:

```ts
type PlanCreateProgressProps = {
  currentStep: 1 | 2 | 3;
};
```

구현 기준:

- 전체 3칸
- 현재 단계까지 primary 색상
- 남은 단계는 `bg-surface-subtle` 또는 `border` 계열 색상

### `src/components/plan/create/PlanTypeOptionCard.tsx`

1단계 유형 선택 카드입니다.

표시 항목:

- 여행
- 하루 약속
- 동아리/모임
- 기타

props 예시:

```ts
import type { LucideIcon } from "lucide-react";

type PlanTypeOptionCardProps = {
  label: string;
  Icon: LucideIcon;
  selected?: boolean;
  onClick?: () => void;
};
```

아이콘은 문자열이나 이모지 대신 `lucide-react` 아이콘 컴포넌트를 전달합니다. 예를 들어 여행은 `Plane`, 하루 약속은 `Utensils`, 동아리/모임은 `Users`, 기타는 `FileText`처럼 매핑합니다.

카드 전체가 선택 버튼 역할을 하므로 `<button>` 기반으로 만드는 것이 좋습니다. 공통 `Card`를 내부 스타일 참고용으로 쓰거나, `button`에 직접 카드 스타일을 적용해도 됩니다.

### `src/components/plan/create/PlanBasicInfoForm.tsx`

2단계 기본 정보 입력 폼입니다.

필드:

- 방 이름
- 시작일
- 종료일

사용할 공통 UI:

- `FormField`
- `Input`

props 예시:

```ts
type PlanBasicInfoFormProps = {
  name: string;
  startDate: string;
  endDate: string;
  onNameChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
};
```

### `src/components/plan/create/PlanSettingsForm.tsx`

3단계 설정 폼입니다.

포함 항목:

- 공금 사용
- 예산 설정 입력, 공금 사용이 켜진 경우만 표시
- 개인 비용 허용
- 편집 권한

사용할 컴포넌트:

- `PlanSettingRow`
- `Input`
- 필요 시 `Card`

props 예시:

```ts
type PlanSettingsFormProps = {
  useSharedFund: boolean;
  budget: string;
  allowPersonalExpense: boolean;
  allowMemberEdit: boolean;
  onUseSharedFundChange: (checked: boolean) => void;
  onBudgetChange: (value: string) => void;
  onAllowPersonalExpenseChange: (checked: boolean) => void;
  onAllowMemberEditChange: (checked: boolean) => void;
};
```

### `src/components/plan/create/PlanSettingRow.tsx`

설정 항목 한 줄입니다.

props 예시:

```ts
type PlanSettingRowProps = {
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children?: React.ReactNode;
};
```

예상 사용:

```tsx
<PlanSettingRow
  title="공금 사용"
  description="공동 자금을 별도 관리"
  checked={useSharedFund}
  onCheckedChange={onUseSharedFundChange}
>
  {useSharedFund ? <Input placeholder="예산을 입력해주세요." /> : null}
</PlanSettingRow>
```

현재 공통 UI에 토글 컴포넌트가 없으므로, 이번 업무에서는 `PlanSettingRow` 안에서 전용 토글 button으로 구현합니다. 공통 `Switch` 컴포넌트는 이번 작업 범위에 포함하지 않습니다.

## 구현 순서

1. `src/components/plan/create` 폴더 생성
2. `PlanCreateProgress` 작성
3. `PlanCreateStepHeader` 작성
4. `PlanTypeOptionCard` 작성
5. `PlanBasicInfoForm` 작성
6. `PlanSettingRow`, `PlanSettingsForm` 작성
7. `src/view/PlanCreateView.tsx`에서 단계 상태와 폼 상태 연결
8. `src/app/plans/new/page.tsx`에서 `PlanCreateView` 렌더링
9. `/plans/new`에서 Figma 4개 상태와 비교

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
/plans/new
  └─ Step 1: 유형 선택
      ├─ 여행
      ├─ 하루 약속
      ├─ 동아리/모임
      └─ 기타

  └─ Step 2: 기본 정보
      ├─ 방 이름
      ├─ 시작일
      └─ 종료일

  └─ Step 3: 설정
      ├─ 공금 사용
      │  └─ ON이면 예산 설정 input 표시
      ├─ 개인 비용 허용
      └─ 편집 권한
```

## Docker 실행 명령어

레포지토리 루트에서 실행합니다.

```bash
cd C:\workspace\0.last\S14P31F204
```

### UI 작업만 확인하는 경우

API 연동 없이 `/plans/new` 화면의 레이아웃, 단계 전환, 선택 상태만 확인하는 경우입니다.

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

브라우저 접속:

```text
http://localhost:3000/plans/new
```

프론트엔드만 중지:

```bash
docker compose stop frontend
```

### 백엔드 API 연결까지 확인하는 경우

방 만들기 버튼에서 실제 API 호출을 하거나, DB 저장/조회까지 확인하는 경우입니다.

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

브라우저 접속:

```text
http://localhost:3000/plans/new
```

API가 프론트에서 상대 경로로 호출되도록 구현되어 있다면 예시는 다음과 같습니다.

```ts
fetch("/api/plans");
```

단, 현재 compose에서 nginx까지 함께 띄우지 않는 경우 `/api` 프록시가 동작하지 않을 수 있습니다. 이때는 프로젝트의 API client 설정 또는 Next.js rewrites 설정에 맞춰 확인해야 합니다.

전체 로컬 통합 환경을 nginx까지 포함해서 확인하는 경우:

```bash
docker compose up -d --build postgres redis backend frontend nginx
```

nginx 포함 접속:

```text
http://localhost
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

브라우저 접속:

```text
http://localhost:3000/plans/new
```

## 담당자에게 전달할 핵심 문장

```text
2번 업무는 /plans/new 플랜 생성 플로우 구현입니다.

src/app/plans/new/page.tsx는 라우트 엔트리로만 두고, 실제 화면 상태와 단계 전환은 src/view/PlanCreateView.tsx에서 관리해주세요.

플랜 생성 전용 컴포넌트는 src/components/plan/create 아래에 작성해주세요.

기존 공통 layout/ui(AppShell, AppHeader, PageContainer, Button, Card, Input, FormField)를 우선 사용하고, 플로우에서만 반복되는 UI는 plan/create 전용 컴포넌트로 분리해주세요.

공통 UI 기본 스타일은 직접 바꾸지 말고, 필요한 경우 className 보정 또는 variant 추가로 처리해주세요.
```
