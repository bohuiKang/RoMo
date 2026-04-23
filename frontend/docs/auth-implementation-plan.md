# Auth Implementation Plan

## 1. 목적

Auth 구현은 회원가입, 로그인, 인증 상태 관리, API 연결을 단계적으로 진행한다.

화면 UI, 폼 상태, API 연결, 전역 인증 상태를 한 번에 처리하지 않는다. 각 단계를 분리해서 Figma 검증, 폼 검증, API 디버깅을 쉽게 만든다.

## 2. 구현 순서 결론

현재 흐름에서는 회원가입을 먼저 구현하는 것이 더 유리하다.

이유:

- 실제 유저 생성 플로우가 있어야 로그인 API를 직접 테스트하기 쉽다.
- 회원가입은 로그인보다 입력 필드와 validation이 많아서 공통 `FormField`, `Input`, `Button` 개선점을 먼저 발견하기 좋다.
- 회원가입 성공 후 로그인 페이지로 이동하는 흐름을 먼저 만들 수 있다.
- 이후 로그인은 생성된 계정으로 검증하면 된다.

단, 백엔드에 테스트 계정이 이미 있고 로그인 화면이 더 급한 업무라면 로그인부터 구현해도 된다. 하지만 Auth 전체 플로우 기준으로는 회원가입 먼저가 자연스럽다.

권장 순서:

```text
1. Auth 전용 UI 보조 컴포넌트 추가
2. Signup 정적 UI
3. Login 정적 UI
4. Signup 상태 / validation
5. Signup API 연결
6. Login 상태 / validation
7. Login API 연결
8. 인증 상태 저장 / 복원 / logout
9. 소셜 로그인 연결
```

## 3. 커밋 단위

### 1단계: Auth 전용 UI 보조 컴포넌트 추가

- Figma 기준으로 로그인/회원가입에서만 반복되는 UI 부품을 먼저 분리한다.
- 이 단계에서는 화면 배치, `useState`, submit handler, API 호출을 넣지 않는다.
- 공통 컴포넌트로 처리 가능한 부분은 그대로 두고, Auth 전용으로 필요한 입력창과 소셜 버튼만 추가한다.

수정 후보:

- `src/components/auth/AuthField.tsx`
- `src/components/auth/AuthInput.tsx`
- `src/components/auth/AuthPasswordInput.tsx`
- `src/components/auth/SocialLoginButton.tsx`

커밋 예시:

```text
feat: add auth ui components
```

### 2단계: Signup 정적 UI 구현

- Figma 회원가입 화면을 기준으로 정적 UI를 구현한다.
- 기존 공통 컴포넌트와 Auth 전용 UI 컴포넌트를 조합해서 사용한다.
- 이 단계에서는 `useState`, submit handler, API 호출을 넣지 않는다.

수정 후보:

- `src/app/(auth)/signup/page.tsx`
- `src/components/auth/SignupView.tsx`

커밋 예시:

```text
feat: add static signup page
```

### 3단계: Login 정적 UI 구현

- Figma 로그인 화면을 기준으로 정적 UI를 구현한다.
- Signup 화면과 공통으로 쓸 수 있는 구조가 있으면 중복을 최소화한다.
- 이 단계에서는 `useState`, submit handler, API 호출을 넣지 않는다.

수정 후보:

- `src/app/(auth)/login/page.tsx`
- `src/components/auth/LoginView.tsx`
- `src/components/auth/SocialLoginButton.tsx`가 필요하면 별도 추가

커밋 예시:

```text
feat: add static login page
```

### 4단계: Signup 폼 상태와 validation 연결

- `"use client"`가 필요한 폼 컴포넌트를 분리한다.
- 회원가입 입력값을 로컬 상태로 관리한다.
- `onChange`, `onSubmit` 이벤트 핸들러를 연결한다.
- 기본 validation을 추가한다.
- validation error는 `FormField`의 `error`와 `Input`의 `invalid`로 표시한다.

수정 후보:

- `src/components/auth/SignupForm.tsx`
- 또는 `src/components/auth/SignupView.tsx`를 client component로 전환

커밋 예시:

```text
feat: connect signup form state
```

### 5단계: Signup API 연결

- 백엔드 API 명세 기준으로 회원가입 요청/응답 타입을 정의한다.
- 회원가입 API 함수는 UI 컴포넌트와 분리한다.
- 성공 시 로그인 페이지로 이동하거나 성공 안내 화면을 보여준다.
- 중복 이메일, validation 실패, 서버 에러를 표시한다.

수정 후보:

- `src/features/auth/api.ts`
- `src/features/auth/types.ts`
- `src/components/auth/SignupForm.tsx`

커밋 예시:

```text
feat: connect signup api
```

### 6단계: Login 폼 상태와 validation 연결

- email, password 입력값을 로컬 상태로 관리한다.
- submit handler를 연결한다.
- submit 중에는 버튼을 disabled 처리한다.
- validation error를 필드 단위로 표시한다.

수정 후보:

- `src/components/auth/LoginForm.tsx`
- 또는 `src/components/auth/LoginView.tsx`를 client component로 전환

커밋 예시:

```text
feat: connect login form state
```

### 7단계: Login API 연결

- 백엔드 API 명세 기준으로 로그인 요청/응답 타입을 정의한다.
- loading, error, success redirect를 처리한다.
- 로그인 성공 후 token 저장 방식과 redirect 정책을 적용한다.

수정 후보:

- `src/features/auth/api.ts`
- `src/features/auth/types.ts`
- `src/components/auth/LoginForm.tsx`

커밋 예시:

```text
feat: connect login api
```

### 8단계: 인증 상태 관리

- 로그인 성공 후 사용자 인증 상태를 앱에서 사용할 수 있게 정리한다.
- token 저장 위치와 refresh 정책은 백엔드 인증 방식에 맞춘다.
- logout, 인증 상태 복원, 만료 처리를 분리한다.

수정 후보:

- `src/features/auth/session.ts`
- `src/stores/authStore.ts`
- `src/features/auth/api.ts`

커밋 예시:

```text
feat: add auth session state
```

### 9단계: 소셜 로그인 연결

- Figma에 소셜 로그인 버튼이 있으면 별도 컴포넌트로 분리한다.
- OAuth 시작 URL, provider 이름, 아이콘, disabled/loading 상태를 고려한다.
- provider별 클릭 handler를 auth 로직과 연결한다.

수정 후보:

- `src/components/auth/SocialLoginButton.tsx`
- `src/features/auth/oauth.ts`

커밋 예시:

```text
feat: add social login actions
```

## 4. 추천 컴포넌트 구조

`page.tsx`는 가능한 얇게 유지한다.

```tsx
import { SignupView } from "@/components/auth/SignupView";

export default function SignupPage() {
  return <SignupView />;
}
```

```tsx
import { LoginView } from "@/components/auth/LoginView";

export default function LoginPage() {
  return <LoginView />;
}
```

추천 파일 구조:

```text
src/components/auth/SignupView.tsx
- 회원가입 화면 전체 레이아웃
- Figma 기준 정적 구조
- AppShell, PageContainer, FormField, Input, Button 조합

src/components/auth/SignupForm.tsx
- "use client"
- 회원가입 입력 상태
- validation
- submit handler
- API 호출 연결

src/components/auth/LoginView.tsx
- 로그인 화면 전체 레이아웃
- Figma 기준 정적 구조
- Signup과 공통 구조가 있으면 최대한 맞춘다

src/components/auth/LoginForm.tsx
- "use client"
- 로그인 입력 상태
- validation
- submit handler
- API 호출 연결

src/components/auth/SocialLoginButton.tsx
- 소셜 로그인 버튼 공통화
- provider별 label/icon/style
```

Auth 전용 화면 공통 wrapper가 반복되면 나중에 분리한다.

```text
src/components/auth/AuthPageShell.tsx
```

단, 처음부터 만들지는 않는다. Signup/Login 정적 UI를 만든 뒤 중복이 명확할 때 분리한다.

## 5. 공통 컴포넌트 사용 기준

기존 공통 컴포넌트를 먼저 사용한다.

- `AppShell`
- `PageContainer`
- `AppHeader`
- `FormField`
- `Input`
- `Button`
- `Card`가 필요한 경우만 사용

공통 컴포넌트 props는 필요한 경우에만 늘린다.

예를 들어 버튼 loading 상태가 필요하더라도, 여러 화면에서 반복될 것이 확실해지기 전까지는 `Button`에 `loading` prop을 바로 추가하지 않는다.

우선은 조합으로 해결한다.

```tsx
<Button fullWidth disabled={isSubmitting}>
  {isSubmitting ? "처리 중" : "가입하기"}
</Button>
```

여러 폼에서 반복되면 그때 `Button`에 `loading` prop 추가를 검토한다.

## 6. Auth 전용 UI 분리 기준

Figma 확인 결과 로그인/회원가입 입력창은 일반 입력창과 시각 규칙이 다르다. 따라서 모든 입력창을 `src/components/ui/Input.tsx` 하나로 억지로 맞추지 않는다.

기본 원칙:

- 공통에서 가져올 수 있는 레이아웃, 버튼, 기본 폼 구조는 재사용한다.
- 로그인/회원가입 화면에서만 반복되는 입력창, 비밀번호 입력창, 소셜 로그인 버튼은 Auth 전용 컴포넌트로 추가한다.
- 지출 입력처럼 다른 도메인에서만 필요한 입력 스타일은 Auth 컴포넌트에 섞지 않는다.
- 공통 컴포넌트 수정은 여러 화면에서 같은 요구가 반복될 때만 검토한다.

Auth 전용으로 추가할 수 있는 컴포넌트:

```text
src/components/auth/AuthField.tsx
- Auth 화면 label, hint, error 영역
- Figma의 Auth label 색상과 간격 기준 반영

src/components/auth/AuthInput.tsx
- 로그인/회원가입용 pill 형태 입력창
- 흰 배경, 그림자, 56px 높이, 큰 radius 기준
- placeholder, disabled, invalid 상태 지원

src/components/auth/AuthPasswordInput.tsx
- AuthInput 기반 password 입력창
- 우측 eye icon 영역 포함
- 초기 정적 UI 단계에서는 토글 이벤트 없이 표시만 한다

src/components/auth/SocialLoginButton.tsx
- Naver, Kakao, Google 버튼 스타일 분리
- provider별 label, icon, background, shadow 관리
```

공통 컴포넌트에서 계속 사용할 것:

```text
Button
- 기본 CTA 버튼은 우선 공통 Button을 사용한다.
- Auth 화면에서만 필요한 radius, height, 위치 조정은 className 조합으로 처리한다.
- 여러 화면에서 같은 loading 패턴이 반복되면 나중에 loading prop 추가를 검토한다.

AppShell / PageContainer / AppHeader
- 화면 전체 폭, 상단 영역, safe area 같은 레이아웃 기준은 공통 컴포넌트를 우선 사용한다.

FormField / Input
- 일반 입력 UI와 개발 확인용 UI에서는 계속 사용한다.
- Auth 화면처럼 Figma에서 명확히 다른 입력 스타일이 필요한 경우 AuthInput을 사용한다.
```

추천 작업 순서:

```text
1. Auth 전용 UI 보조 컴포넌트 추가
2. Signup 정적 UI를 Figma 기준으로 재정렬
3. Login 정적 UI를 Figma 기준으로 추가
4. Signup/Login 상태, validation, API 연결 진행
```

이렇게 나누면 `/dev/ui`의 공통 컴포넌트 확인 화면은 유지하면서, `/signup`, `/login`은 Figma에 맞는 Auth 전용 UI로 구현할 수 있다.

## 7. Signup 입력 필드 후보

백엔드 API 명세와 Figma에 맞춰 최종 확정한다.

예상 필드:

- email
- password
- passwordConfirm
- name 또는 nickname
- 약관 동의가 있으면 agreement

기본 validation:

- email 필수
- email 형식 확인
- password 필수
- password 최소 길이 확인
- passwordConfirm 일치 확인
- name 또는 nickname 필수
- 약관 동의가 필수이면 체크 여부 확인

## 8. Login 입력 필드 후보

백엔드 API 명세와 Figma에 맞춰 최종 확정한다.

예상 필드:

- email
- password

기본 validation:

- email 필수
- email 형식 확인
- password 필수
- submit 중 버튼 disabled
- 서버 에러는 폼 하단 또는 관련 필드에 표시

## 9. 상태 관리 방식

폼 입력값은 로컬 상태로 충분하다.

```tsx
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [error, setError] = useState<string | null>(null);
const [isSubmitting, setIsSubmitting] = useState(false);
```

전역 auth store는 다음 경우에 도입한다.

- 로그인 사용자 정보가 여러 화면에서 필요할 때
- access token, refresh token 처리 정책이 정해졌을 때
- 앱 진입 시 인증 상태 복원이 필요할 때
- logout, token refresh, session 만료 처리가 필요할 때

폼 입력값 자체는 전역 store에 넣지 않는다.

## 10. API 연결 방식

컴포넌트 안에서 직접 endpoint 문자열과 fetch 옵션을 흩뿌리지 않는다.

권장 구조:

```text
src/features/auth/api.ts
src/features/auth/types.ts
```

예시:

```ts
export type SignupRequest = {
  email: string;
  password: string;
  name: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type LoginResponse = {
  accessToken: string;
  refreshToken?: string;
};
```

컴포넌트에서는 함수만 호출한다.

```tsx
await signup({ email, password, name });
await login({ email, password });
```

## 11. `/dev/ui` 유지 이유

`/dev/ui`는 Auth 화면 구현 이후에도 유지하는 것이 좋다.

- 공통 컴포넌트 변경 시 회귀 확인 가능
- Figma와 공통 컴포넌트 상태를 비교하기 쉬움
- Auth 화면 문제가 페이지 조합 문제인지, 공통 컴포넌트 문제인지 분리 가능
- Button, Input, FormField, Card, Chip, Avatar 상태를 한 화면에서 확인 가능

운영 배포에서 노출 여부는 나중에 결정한다.

선택지:

- 개발 중에는 유지
- 운영 배포 전 제거
- `NODE_ENV === "production"`일 때 `notFound()` 처리

## 12. Figma 검증 기준

Figma 링크를 받은 뒤 다음 항목을 비교한다.

- 화면 폭과 safe area
- 상단 여백
- 제목, 설명 텍스트 스타일
- input 높이와 radius
- input 간격
- CTA 버튼 높이와 radius
- 버튼 하단 위치
- 소셜 로그인 버튼 형태
- error message 위치
- 색상 token 차이

차이가 있으면 페이지에서만 맞출지, 공통 컴포넌트를 수정할지 먼저 판단한다.

공통 컴포넌트 수정 기준:

- 여러 화면에서 같은 차이가 반복될 경우
- Figma의 기본 컴포넌트 규칙과 현재 공통 컴포넌트가 다를 경우

페이지 단위 수정 기준:

- Auth 화면에만 필요한 특수 spacing
- Auth 화면에만 필요한 문구 배치
- 특정 CTA 영역의 예외 레이아웃

## 13. 완료 기준

- Signup 정적 UI가 Figma 기준으로 구현되어 있다.
- Login 정적 UI가 Figma 기준으로 구현되어 있다.
- `npm run lint`가 통과한다.
- `/signup`, `/login`에서 화면이 정상 표시된다.
- input, button, error 상태가 이후 로직 연결을 고려한 구조로 작성되어 있다.
- Signup API와 Login API 연결 커밋이 분리되어 있다.
- 공통 컴포넌트 수정이 필요한 경우 별도 수정안으로 분리되어 있다.
