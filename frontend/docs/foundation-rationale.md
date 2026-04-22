# Frontend Foundation Rationale

이 문서는 프론트엔드 초기 기반 코드가 왜 현재 구조로 작성되었는지 설명하기 위한 문서이다.


## 1. 현재 진행 상태

`implementation-plan.md` 기준으로 현재 진행된 범위는 1차 작업인 "최소 공통 세트"이다.

완료된 항목:

- `src/app/globals.css` 디자인 토큰 초안 정리
- `src/app/layout.tsx` 최상위 앱 layout 정리
- `src/lib/utils/cn.ts` className 조합 유틸 추가
- `src/components/layout` 기본 레이아웃 컴포넌트 추가
- `src/components/ui` 최소 공통 UI 컴포넌트 추가

아직 진행하지 않은 항목:

- `/dev/ui` 임시 쇼케이스 페이지
- Figma 기준 `/login` 화면 구현
- mock 데이터 기반 화면 조립
- 추가 공통 컴포넌트 확장
- 도메인 컴포넌트 확장
- API 연결

## 2. 최소 공통 세트부터 시작한 이유

처음부터 모든 공통 컴포넌트를 만들지 않고, 여러 화면에서 반복될 가능성이 높은 최소 요소만 먼저 만들었다.

이유:

- Figma 화면마다 세부 spacing이나 상태가 달라질 수 있다.
- 반복 여부가 확실하지 않은 컴포넌트를 너무 빨리 공통화하면 props가 과하게 늘어날 수 있다.
- 실제 화면 조립 전에 공통 컴포넌트를 많이 만들면 화면 구현보다 추상화에 더 많은 비용이 들어갈 수 있다.
- Login, Signup, PlanCreate 같은 대표 화면을 조립하면서 실제 반복 패턴을 검증하는 편이 더 안전하다.

따라서 현재는 앱 전체 기반과 거의 확실히 반복되는 UI만 먼저 만들었다.

## 3. `globals.css`를 먼저 정리한 이유

`globals.css`는 앱 전체에서 공유하는 디자인 기준을 정의하는 곳이다.

현재 정의한 주요 토큰:

- `--background`: 앱 기본 배경색
- `--foreground`: 기본 텍스트 색상
- `--primary`: 주요 CTA 색상
- `--muted`: 보조 텍스트 색상
- `--surface`: 카드와 입력창 같은 표면 색상
- `--border`: 기본 테두리 색상
- `--radius-*`: 공통 모서리 반경
- `--shadow-*`: 버튼과 카드 그림자
- `--app-max-width`: 모바일 앱 기준 최대 폭

Figma에서 확인한 화면들은 대체로 모바일 폭 `424px~449px` 사이였고, 배경색은 `#f9fafb`, 주요 버튼 색상은 `#55d2c3` 계열이었다.

이 값을 CSS 변수로 분리한 이유:

- 색상과 radius가 여러 컴포넌트에 반복되기 때문이다.
- 나중에 디자인이 바뀌어도 컴포넌트 파일을 일일이 수정하지 않기 위해서이다.
- Tailwind class와 함께 쓰면서도 디자인 토큰의 출처를 명확히 하기 위해서이다.

`@theme inline`은 Tailwind v4에서 CSS 변수를 utility token으로 노출하기 위한 설정이다.

예를 들어 `--color-primary: var(--primary)`를 정의하면 컴포넌트에서 다음처럼 사용할 수 있다.

```tsx
className="bg-primary text-primary-foreground"
```

## 4. `layout.tsx`를 정리한 이유

`src/app/layout.tsx`는 Next.js App Router에서 모든 페이지를 감싸는 최상위 layout이다.

현재 정리한 내용:

- `lang="ko"`로 한국어 문서임을 명시
- 앱 기본 metadata를 `RoMo` 기준으로 변경
- `body`에 `min-h-dvh`를 적용해 모바일 브라우저 높이를 안정적으로 사용

이 파일은 특정 화면을 하드코딩한 것이 아니라, 모든 페이지가 공유하는 HTML 기반 구조를 정의한다.

실제 페이지는 `{children}` 위치에 라우트별로 들어간다.

예시:

- `/login` 접속 시 `src/app/(auth)/login/page.tsx`가 children으로 들어간다.
- `/plans` 접속 시 `src/app/plans/page.tsx`가 children으로 들어간다.

## 5. `cn` 유틸을 만든 이유

Tailwind는 스타일을 className으로 조합한다.

컴포넌트가 `selected`, `disabled`, `invalid`, `variant` 같은 상태를 가지면 조건부 className이 자주 필요하다.

예를 들어 Chip 컴포넌트는 선택 여부에 따라 스타일이 달라진다.

```tsx
selected
  ? "border-primary bg-primary text-primary-foreground"
  : "border-border bg-surface text-foreground"
```

이런 조건을 문자열 덧셈으로 처리하면 코드가 길어지고 공백 누락이 생기기 쉽다.

`cn`을 사용하면 조건부 class를 더 읽기 쉽게 합칠 수 있다.

```tsx
className={cn(
  "base-class",
  selected && "selected-class",
  disabled && "disabled-class",
  className,
)}
```

즉, `cn`은 조건부 Tailwind className을 안전하고 일관되게 합치기 위한 작은 공통 유틸이다.

## 6. `components/layout`을 분리한 이유

`components/layout`에는 화면의 큰 구조를 잡는 컴포넌트를 둔다.

현재 추가한 컴포넌트:

- `AppShell`
- `PageContainer`
- `AppHeader`
- `BottomActionBar`

이 컴포넌트들은 버튼이나 입력창처럼 작은 UI가 아니라, 페이지 전체의 구조를 잡는 역할을 한다.

### AppShell

모바일 웹앱 형태의 중앙 정렬 shell이다.

역할:

- 화면 전체 배경 적용
- 앱 최대 폭 제한
- 데스크톱에서도 모바일 앱처럼 중앙에 표시
- 세로 방향 layout 기반 제공

Figma 화면이 모바일 기준으로 설계되어 있으므로, 앱 전체를 `max-width: 448px` 기준으로 중앙에 두는 구조가 적합하다.

### PageContainer

페이지 본문 영역의 기본 여백과 flex 영역을 제공한다.

역할:

- 페이지 좌우 padding 기본값 적용
- 본문 영역이 남은 높이를 채우도록 구성
- 화면마다 반복되는 `main` 구조를 통일

Figma의 주요 화면은 좌우 여백이 약 `20px~21px`이므로 `px-5`를 기본값으로 잡았다.

### AppHeader

상단 제목, 설명, 좌우 액션을 처리하는 공통 헤더이다.

지원하는 패턴:

- 로그인, 회원가입처럼 좌측 정렬 제목만 있는 헤더
- 지출 추가처럼 가운데 제목과 좌우 액션이 있는 헤더
- 마이페이지처럼 제목과 설명이 함께 있는 헤더

여러 화면에서 상단 구조가 반복되므로 공통 레이아웃 컴포넌트로 분리했다.

### BottomActionBar

주요 CTA를 화면 하단에 배치하는 영역이다.

Figma에서 반복되는 패턴:

- 인트로의 `시작하기`
- 플랜 생성의 `다음`
- 지출 등록의 `저장`

모바일 화면에서는 주요 액션이 하단에 고정되는 경우가 많기 때문에, 이를 일관되게 처리하기 위해 별도 컴포넌트로 분리했다.

## 7. `components/ui`를 분리한 이유

`components/ui`에는 도메인 의미가 없는 범용 UI를 둔다.

현재 추가한 컴포넌트:

- `Button`
- `Input`
- `FormField`
- `Card`
- `Chip`
- `Avatar`
- `AvatarStack`

이 컴포넌트들은 auth, plan, expense, settlement 중 특정 도메인에 묶이지 않고 여러 화면에서 반복될 가능성이 높다.

### Button

앱 전반에서 사용하는 공통 버튼이다.

지원하는 것:

- `variant`: primary, secondary, ghost, outline
- `size`: sm, md, lg
- `fullWidth`
- `leftIcon`, `rightIcon`

Figma에서 primary 버튼은 pill 형태, 메인 컬러, 그림자가 반복된다. 이를 기본 variant로 두고, 이후 화면에서 필요한 보조 버튼은 variant로 확장할 수 있게 했다.

### Input

기본 입력창 스타일과 에러 상태를 제공한다.

Figma에서 로그인, 회원가입, 플랜 생성, 지출 등록 화면에 입력창이 반복된다.

입력창은 높이와 radius가 화면마다 비슷하기 때문에 공통 컴포넌트로 분리했다.

### FormField

label, 입력 요소, hint, error를 묶는 컴포넌트이다.

반복되는 구조:

- label
- input
- error message
- hint message

이 구조를 화면마다 직접 작성하면 label 간격과 에러 표시 방식이 달라질 수 있으므로 공통화했다.

### Card

카드형 surface의 기본 스타일을 제공한다.

PlanCard, ExpenseCard, 통계 블록, 마이페이지 프로필 카드처럼 도메인별 카드가 많아질 수 있다.

현재 `Card`는 도메인 로직 없이 surface, border, shadow만 제공한다. 실제 의미가 있는 카드는 `components/plan`, `components/expense`에서 이 Card를 기반으로 확장하는 방향이 적합하다.

### Chip

멤버, 카테고리, 옵션 선택에 사용하는 pill 형태 선택 컴포넌트이다.

Figma에서 반복되는 패턴:

- 결제자 선택
- 함께한 사람 선택
- 플랜 유형 선택 일부
- 카테고리 또는 옵션 선택

선택 여부에 따라 색상과 border가 달라지므로 `selected` prop을 제공한다.

### Avatar

사용자 또는 멤버를 원형 이니셜이나 이미지로 표시한다.

Figma에서 멤버는 `김`, `박`, `이`, `최`처럼 원형 이니셜로 반복 표시된다.

처음에는 `MemberAvatar`라는 이름도 고려했지만, `components/ui`에 들어가는 범용 컴포넌트이므로 `Avatar`가 더 적절하다.

### AvatarStack

여러 Avatar를 겹쳐 표시한다.

Figma의 플랜 상세, 멤버 표시 영역에서 여러 멤버 이니셜이 겹쳐 표시된다.

`max`보다 많은 인원이 있으면 `+N` 형태로 숨겨진 인원을 표시할 수 있게 했다.

## 8. 왜 아직 BottomNav, Tabs, BottomSheet를 만들지 않았는가

이 컴포넌트들도 필요할 가능성이 높지만, 아직 최소 세트에는 포함하지 않았다.

이유:

- `BottomNav`는 Main, Statistics, MyPage 계열에서 실제 구조를 확인한 뒤 만드는 편이 안전하다.
- `Tabs`는 PlanDetail과 Statistics에서 같은 구조로 쓸 수 있는지 확인이 필요하다.
- `BottomSheet`는 MemberAdd와 ReceiptReview에서 같은 구조로 추상화 가능한지 확인이 필요하다.
- `Switch`는 PlanCreate 설정 화면에서 실제 설정 row와 함께 구현하며 확인하는 편이 좋다.

즉, 미리 모든 것을 만드는 대신 실제 화면에서 두 번 이상 반복되는지 확인한 뒤 공통화한다.

## 9. 앞으로의 검증 방식

다음 단계에서는 두 가지 방식으로 현재 공통 기반을 검증한다.

### `/dev/ui` 임시 쇼케이스 페이지

목적:

- Button, Input, Card, Chip, Avatar 같은 공통 UI를 한 화면에서 확인
- selected, disabled, invalid 같은 상태를 빠르게 확인
- 실제 화면 구현 전 스타일 이상 여부를 점검

주의:

- 제품 기능 페이지가 아니라 개발 확인용 페이지이다.
- PR 전 유지 여부를 다시 결정한다.
- 공통 컴포넌트를 dev 페이지 기준으로 과하게 맞추지 않는다.

### `/login` Figma 기준 구현

목적:

- AppShell, AppHeader, PageContainer, FormField, Button, Input이 실제 화면에서 잘 조립되는지 확인
- Figma spacing과 모바일 화면 구성이 자연스러운지 확인
- 이후 auth API 연결의 기반을 만든다.


## 11. 현재 구조의 장점

- Figma 모바일 기준을 앱 전역 shell에 반영했다.
- 디자인 토큰을 CSS 변수로 분리해 변경 비용을 줄였다.
- layout 컴포넌트와 ui 컴포넌트의 책임을 분리했다.
- 도메인 컴포넌트가 생기기 전에 범용 UI 최소 세트를 마련했다.
- 화면 구현 전에 상태 관리와 mock/API 연결 전략을 문서화했다.
- 공통화 기준을 "미리 만들기"가 아니라 "반복 확인 후 승격"으로 잡았다.

## 12. 현재 구조의 한계와 다음 과제

현재 구조는 아직 실제 화면에서 검증되지 않았다.

따라서 다음 단계에서는 다음을 확인해야 한다.

- `/dev/ui`에서 공통 UI의 기본 상태가 깨지지 않는지 확인
- `/login` 화면에서 Figma spacing과 실제 컴포넌트 조립이 맞는지 확인
- Button, Input, FormField의 props가 부족하거나 과하지 않은지 확인
- `AppHeader`가 인증 화면과 지출 화면의 헤더 구조를 모두 감당할 수 있는지 확인
- 공통 UI로 두기 애매한 요소는 도메인 컴포넌트로 분리

이 과정을 통해 현재 기반을 유지할지, 수정할지, 또는 일부 컴포넌트를 도메인 영역으로 내릴지 판단한다.
