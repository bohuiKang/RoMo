# Signup API Connection Plan

## 1. 목적

회원가입 정적 UI와 프론트 validation까지 완료된 상태에서, 백엔드 회원가입 API를 연결한다.

이번 단계의 목표는 다음과 같다.

- 프론트에서 백엔드 API base URL을 일관되게 관리한다.
- 백엔드 공통 응답 형식에 맞는 API client를 만든다.
- 회원가입 요청 전에 필수 약관 ID를 조회한다.
- 회원가입 submit 시 실제 `/api/auth/signup`을 호출한다.
- 성공 시 로그인 화면으로 이동한다.
- 실패 시 백엔드 에러 메시지를 사용자에게 표시한다.

이번 단계에서는 로그인 API, token 저장, 전역 auth store, 소셜 로그인, 이메일 인증번호 UI는 다루지 않는다.

## 2. 사전 확인

백엔드는 Docker로 실행한다.

```bash
cd /c/workspace/0.last/S14P31F204
docker compose up postgres redis backend
```

백엔드가 정상 실행되면 로그에 다음 문구가 나온다.

```text
Tomcat started on port 8080
Started BackendApplication
```

약관 API가 정상인지 확인한다.

```bash
curl -v http://localhost:8080/api/terms
```

확인된 응답 예시는 다음과 같다.

```json
{
  "status": 200,
  "message": "약관 목록을 성공적으로 조회했습니다.",
  "data": [
    {
      "id": 1,
      "title": "서비스 이용약관",
      "isRequired": true,
      "isActive": true
    },
    {
      "id": 2,
      "title": "개인정보 처리방침",
      "isRequired": true,
      "isActive": true
    },
    {
      "id": 3,
      "title": "마케팅 정보 수신 동의",
      "isRequired": false,
      "isActive": true
    }
  ]
}
```

현재 Figma 회원가입 화면에는 약관 체크박스가 없고, "가입 시 서비스 약관과 개인정보 처리방침에 동의하게 됩니다" 문구만 있다.
따라서 이번 단계에서는 `GET /api/terms`에서 `isRequired: true`인 약관 ID를 자동으로 `termIds`에 포함한다.

추후 약관 체크박스 UI를 만들면, 사용자가 체크한 약관 ID만 `termIds`로 보내도록 변경한다.

## 3. 백엔드 API 스펙

### 3.1 약관 목록 조회

```http
GET /api/terms
```

응답 데이터:

```ts
type TermResponse = {
  id: number;
  title: string;
  content: string;
  version: string;
  isRequired: boolean;
  isActive: boolean;
};
```

### 3.2 회원가입

```http
POST /api/auth/signup
```

요청 body:

```ts
type SignupRequest = {
  email: string;
  password: string;
  username: string;
  termIds: number[];
};
```

백엔드 DTO 기준:

- `email`: 필수, 이메일 형식
- `password`: 필수, 최소 8자
- `username`: 필수
- `termIds`: 필수 약관 검증에 사용

응답은 공통 형식이다.

```ts
type ApiResponse<T> = {
  status: number;
  message: string;
  data: T;
};
```

실패 시에도 백엔드는 같은 공통 형식으로 `message`를 내려준다.

```json
{
  "status": 400,
  "message": "이미 가입된 이메일입니다.",
  "data": null
}
```

## 4. 수정 대상

```text
frontend/src/lib/config/env.ts
frontend/src/lib/api/client.ts
frontend/src/features/auth/api.ts
frontend/src/components/auth/SignupForm.tsx
```

현재 `env.ts`, `client.ts`, `features/auth/api.ts`는 비어 있으므로 이번 단계에서 기본 구조를 만든다.

## 5. 구현 계획

### 5.1 API base URL 추가

파일:

```text
frontend/src/lib/config/env.ts
```

구현:

```ts
export const env = {
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080",
} as const;
```

개발 기본값은 `http://localhost:8080`으로 둔다.
나중에 배포 환경에서는 `NEXT_PUBLIC_API_BASE_URL`로 교체한다.

이 설정은 백엔드를 Docker로 실행하는지, 로컬에서 직접 실행하는지와 별개로 필요하다.
프론트는 회원가입 API를 호출할 때 백엔드가 어느 origin에 있는지 알아야 한다.

로컬 개발에서는 다음 구조를 기본으로 본다.

```text
Frontend: http://localhost:3000
Backend:  http://localhost:8080
```

따라서 지금 단계에서는 코드에 fallback 값을 둔다.

```ts
export const env = {
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080",
} as const;
```

이렇게 하면 `frontend/.env.local`이 없어도 로컬 백엔드가 `8080` 포트로 떠 있으면 API 연결을 확인할 수 있다.

추후 환경별로 API 주소를 분리할 때는 `frontend/.env.local` 또는 배포 환경 변수에 다음 값을 둔다.

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
```

운영/개발 서버에서는 다음처럼 실제 API 주소로 바꾼다.

```env
NEXT_PUBLIC_API_BASE_URL=https://api.example.com
```

주의:

- `NEXT_PUBLIC_` prefix가 붙은 값은 브라우저 번들에 노출된다.
- API base URL은 비밀값이 아니므로 노출되어도 괜찮다.
- DB password, JWT secret, OAuth client secret 같은 값은 절대 `NEXT_PUBLIC_` 환경변수에 넣지 않는다.

### 5.2 공통 API client 추가

파일:

```text
frontend/src/lib/api/client.ts
```

역할:

- API base URL 결합
- JSON request body 직렬화
- JSON response 파싱
- `credentials: "include"` 기본 적용
- 실패 응답에서 백엔드 `message`를 추출해 에러로 던짐

구현 방향:

```ts
import { env } from "@/lib/config/env";

export type ApiResponse<T> = {
  status: number;
  message: string;
  data: T;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, headers, ...rest } = options;

  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok) {
    throw new ApiError(
      payload.message || "요청 처리 중 오류가 발생했습니다.",
      response.status,
    );
  }

  return payload.data;
}
```

주의:

- `204 No Content` 응답을 처리해야 하는 API가 생기면 `response.status === 204` 처리를 추가한다.
- 이번 signup/terms API는 JSON 응답을 반환하므로 위 구조로 충분하다.

### 5.3 Auth API 함수 추가

파일:

```text
frontend/src/features/auth/api.ts
```

구현:

```ts
import { apiRequest } from "@/lib/api/client";

export type TermResponse = {
  id: number;
  title: string;
  content: string;
  version: string;
  isRequired: boolean;
  isActive: boolean;
};

export type SignupRequest = {
  email: string;
  password: string;
  username: string;
  termIds: number[];
};

export type SignupResponse = {
  email: string;
  username: string;
  role: string;
  provider?: string | null;
  createdAt?: string;
};

export function getTerms() {
  return apiRequest<TermResponse[]>("/api/terms");
}

export function signup(request: SignupRequest) {
  return apiRequest<SignupResponse>("/api/auth/signup", {
    method: "POST",
    body: request,
  });
}
```

`SignupResponse`는 백엔드 `UserResponse` 기준으로 둔다.
프론트에서 당장 사용하지 않는 필드는 선택 타입으로 둔다.

### 5.4 SignupForm에 API 연결

파일:

```text
frontend/src/components/auth/SignupForm.tsx
```

추가 import:

```ts
import { useRouter } from "next/navigation";
import { getTerms, signup } from "@/features/auth/api";
```

추가 state:

```ts
const router = useRouter();
const [formError, setFormError] = useState<string | null>(null);
const [isSubmitting, setIsSubmitting] = useState(false);
```

submit 흐름:

```ts
const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  setFormError(null);

  const nextErrors = validateSignup(values);
  setErrors(nextErrors);

  if (Object.keys(nextErrors).length > 0) {
    return;
  }

  setIsSubmitting(true);

  try {
    const terms = await getTerms();
    const requiredTermIds = terms
      .filter((term) => term.isRequired)
      .map((term) => term.id);

    await signup({
      username: values.username.trim(),
      email: values.email.trim(),
      password: values.password,
      termIds: requiredTermIds,
    });

    router.push("/login");
  } catch (error) {
    setFormError(
      error instanceof Error
        ? error.message
        : "회원가입 처리 중 오류가 발생했습니다.",
    );
  } finally {
    setIsSubmitting(false);
  }
};
```

버튼 처리:

```tsx
<Button type="submit" fullWidth disabled={isSubmitting}>
  {isSubmitting ? "처리 중" : "회원가입"}
</Button>
```

폼 에러 표시:

```tsx
{formError ? (
  <p className="text-center text-sm leading-5 text-danger">{formError}</p>
) : null}
```

## 6. 이메일 전송 버튼 처리

현재 이메일 `전송` 버튼은 이메일 형식이 유효하면 활성 스타일로 바뀐다.
이번 signup API 연결 단계에서는 이 버튼에 이메일 발송 API를 연결하지 않는다.

이유:

- Figma 현재 화면에는 인증번호 입력 UI가 없다.
- SMTP 설정이 없으면 `/api/auth/send-email` 호출이 실패할 수 있다.
- 백엔드 설정상 `EMAIL_VERIFICATION_ENABLED=false`이면 회원가입 자체에는 이메일 인증이 필요 없다.

추후 이메일 인증 플로우를 만들 때 별도 단계로 처리한다.

추후 작업 후보:

```text
1. 이메일 전송 API 연결
2. 인증번호 입력 필드 추가
3. 인증번호 검증 API 연결
4. 이메일 인증 완료 상태 관리
5. EMAIL_VERIFICATION_ENABLED=true 환경에서 회원가입 검증
```

## 7. 약관 처리 정책

이번 단계:

- `GET /api/terms` 호출
- `isRequired: true`인 약관 ID만 자동 선택
- `signup` 요청의 `termIds`에 포함

나중 단계:

- 약관 체크박스 UI 추가
- 필수 약관 미체크 시 프론트 validation 에러 표시
- 선택 약관은 사용자가 체크한 경우에만 `termIds`에 포함

현재 Figma 문구는 자동 동의 안내 문구이므로, 이번 단계에서 자동 포함하는 방식이 UI와 가장 일관된다.

## 8. 검증 계획

코드 수정 후 실행:

```bash
npm.cmd run lint
```

사용자 수동 확인:

1. 백엔드 실행

```bash
docker compose up postgres redis backend
```

2. 프론트 dev 서버 실행

```bash
cd frontend
npm run dev
```

3. `/signup`에서 회원가입 테스트

테스트 값:

```text
사용자명: 테스트유저
이메일: test-${timestamp}@example.com
비밀번호: password123
비밀번호 확인: password123
```

기대 결과:

- 성공 시 `/login`으로 이동
- 중복 이메일이면 백엔드 에러 메시지가 form-level error로 표시
- 필수 입력 누락 시 프론트 validation error 표시
- 이메일 형식 오류 시 프론트 validation error 표시
- 비밀번호 확인 불일치 시 프론트 validation error 표시

## 9. 브랜치 전략

API 연결은 UI 정적 작업과 분리하는 것이 좋다.

권장 브랜치:

```bash
git switch -c codex/connect-signup-api
```

이미 브랜치가 있으면:

```bash
git switch codex/connect-signup-api
```

현재 UI/validation 작업이 아직 커밋되지 않았다면, 먼저 별도 커밋으로 정리한 뒤 API 연결 브랜치를 만드는 것이 좋다.

예시:

```bash
git status
git add frontend/src/app frontend/src/components/auth frontend/src/app/globals.css
git commit -m "feat: add auth static views and signup validation"
git switch -c codex/connect-signup-api
```

## 10. 완료 기준

- `frontend/src/lib/config/env.ts`에 API base URL이 정의되어 있다.
- `frontend/src/lib/api/client.ts`에 공통 API client가 있다.
- `frontend/src/features/auth/api.ts`에 `getTerms`, `signup` 함수가 있다.
- `SignupForm` submit이 실제 signup API를 호출한다.
- 필수 약관 ID가 `termIds`로 포함된다.
- 성공 시 `/login`으로 이동한다.
- 실패 시 백엔드 에러 메시지가 표시된다.
- `npm.cmd run lint`가 통과한다.
