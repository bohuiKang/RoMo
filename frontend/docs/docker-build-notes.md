# Docker 빌드 검증 중 변경된 프론트 코드 기록

## 개요

프론트엔드 Docker 설정을 추가한 뒤 실제로 `npm run build`와 Docker 실행 검증을 진행했습니다.

검증 과정에서 Dockerfile 자체와 별개로 Next.js production build가 실패하는 원인이 발견되어 일부 프론트 코드도 수정했습니다.

이 문서는 해당 변경이 왜 필요했는지 기록하기 위한 문서입니다.

## 1. `next/font/google` 제거

### 변경 파일

- `frontend/src/app/layout.tsx`
- `frontend/src/app/globals.css`

### 발생한 문제

Next.js production build 중 다음 오류가 발생했습니다.

```text
Failed to fetch `Geist` from Google Fonts.
Failed to fetch `Geist Mono` from Google Fonts.
```

기존 `layout.tsx`에서는 다음처럼 Google Fonts를 사용하고 있었습니다.

```ts
import { Geist, Geist_Mono } from "next/font/google";
```

`next/font/google`은 빌드 시점에 Google Fonts에 접근해서 폰트 정보를 가져옵니다.

로컬이나 서버, CI 환경에서 외부 네트워크 접근이 제한되어 있으면 이 단계에서 build가 실패할 수 있습니다.

### 수정 내용

`layout.tsx`에서 Google Fonts import와 관련 설정을 제거했습니다.

변경 전:

```tsx
import { Geist, Geist_Mono } from "next/font/google";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
```

변경 후:

```tsx
import "./globals.css";
```

그리고 `globals.css`의 Tailwind font token도 Google font 변수 대신 시스템 폰트로 변경했습니다.

변경 전:

```css
--font-sans: var(--font-geist-sans);
--font-mono: var(--font-geist-mono);
```

변경 후:

```css
--font-sans: Arial, Helvetica, sans-serif;
--font-mono: "Courier New", Courier, monospace;
```

### 변경 이유

Docker 이미지 빌드와 서버/CI 배포가 외부 Google Fonts 네트워크 상태에 의존하지 않도록 하기 위해서입니다.

이 변경 후 Next.js production build가 Google Fonts 요청 없이 진행됩니다.

### 되돌릴 수 있는지

되돌릴 수 있습니다.

다만 다시 `next/font/google`을 사용하면 빌드 환경에서 Google Fonts 접근이 막혀 있을 때 build가 실패할 수 있습니다.

Geist 폰트를 유지하면서 안정적으로 배포하려면 다음 방식이 더 좋습니다.

```text
폰트 파일을 프로젝트에 포함
→ next/font/local 사용
→ 외부 네트워크 없이 build 가능
```

## 2. 빈 `page.tsx` 파일에 placeholder 컴포넌트 추가

### 변경 파일

다음 App Router page 파일들이 비어 있었습니다.

- `frontend/src/app/(auth)/login/page.tsx`
- `frontend/src/app/(auth)/signup/page.tsx`
- `frontend/src/app/invite/[token]/page.tsx`
- `frontend/src/app/me/page.tsx`
- `frontend/src/app/me/notifications/page.tsx`
- `frontend/src/app/me/settings/page.tsx`
- `frontend/src/app/plans/page.tsx`
- `frontend/src/app/plans/new/page.tsx`
- `frontend/src/app/plans/[planId]/page.tsx`
- `frontend/src/app/plans/[planId]/expenses/new/page.tsx`
- `frontend/src/app/plans/[planId]/expenses/[expenseId]/page.tsx`
- `frontend/src/app/plans/[planId]/expenses/[expenseId]/edit/page.tsx`
- `frontend/src/app/plans/[planId]/members/page.tsx`
- `frontend/src/app/plans/[planId]/settings/page.tsx`
- `frontend/src/app/plans/[planId]/settlement/page.tsx`
- `frontend/src/app/plans/[planId]/share/page.tsx`

공통 placeholder 컴포넌트도 추가했습니다.

- `frontend/src/components/common/PlaceholderPage.tsx`

### 발생한 문제

Next.js production build의 TypeScript 검증 단계에서 다음 오류가 발생했습니다.

```text
Type error: File '.../frontend/src/app/(auth)/login/page.tsx' is not a module.
```

Next.js App Router에서 `page.tsx`는 라우트 엔트리 파일입니다.

파일이 존재하지만 아무 export도 없으면 Next.js가 해당 파일을 페이지 모듈로 처리할 수 없어 build가 실패합니다.

### 수정 내용

비어 있던 각 `page.tsx`에 최소한의 default export를 추가했습니다.

예:

```tsx
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function LoginPage() {
  return <PlaceholderPage title="Login" />;
}
```

공통 placeholder 컴포넌트:

```tsx
type PlaceholderPageProps = {
  title: string;
};

export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
    </main>
  );
}
```

### 변경 이유

Docker 이미지 빌드는 내부에서 `npm run build`를 실행합니다.

따라서 Next.js production build가 통과하지 않으면 Docker 이미지 빌드도 실패합니다.

빈 `page.tsx` 파일들을 최소 페이지 컴포넌트로 채워 build가 통과하도록 수정했습니다.

### 되돌릴 수 있는지

나중에 실제 화면을 구현하면 placeholder 코드는 자연스럽게 교체하면 됩니다.

단, `page.tsx` 파일을 빈 파일로 되돌리면 production build가 다시 실패할 수 있습니다.

아직 구현하지 않은 페이지라면 최소한 다음 형태는 유지해야 합니다.

```tsx
export default function Page() {
  return null;
}
```

## 3. 현재 검증 결과

위 변경 후 다음 항목을 확인했습니다.

```bash
npm run build
```

성공했습니다.

또한 Docker 이미지 빌드와 컨테이너 실행도 확인했습니다.

```bash
docker build -t romo-frontend:local ./frontend
docker run --rm --name romo-frontend -p 3000:3000 romo-frontend:local
curl http://localhost:3000
```

`curl` 실행 시 HTML이 출력되어 컨테이너가 정상 실행되는 것을 확인했습니다.

## 4. 정리

Dockerfile만 추가해도 되는 상황처럼 보였지만, 실제 Next.js production build 검증 과정에서 두 가지 문제가 확인되었습니다.

```text
1. Google Fonts 외부 네트워크 의존으로 인한 build 실패 가능성
2. 빈 App Router page 파일로 인한 build 실패
```

따라서 Docker 배포 가능 상태를 만들기 위해 위 프론트 코드 변경이 함께 포함되었습니다.

이 변경들은 Docker 실행 안정성을 위한 최소 수정이며, 실제 화면 구현이 진행되면 placeholder page들은 각 화면 컴포넌트로 교체하면 됩니다.
