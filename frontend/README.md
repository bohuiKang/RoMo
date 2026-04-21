# ROMO Frontend

ROMO 프론트엔드 프로젝트입니다.  
여행/약속 기반 공동 경비 기록 및 정산 서비스를 위한 Next.js 프론트엔드 구조를 정의합니다.

---

## 0. 프로젝트 실행 명령어 (다른 파트에서 실행하고 싶을때)
```bash
cd frontend
npm install
npm run dev
```

## 1. 프로젝트 생성 명령어 (초기 설정자만)

현재 프로젝트는 **Next.js + App Router + TypeScript** 기준으로 생성했습니다.

```bash
npx create-next-app@latest frontend
cd frontend
npm run dev
```

생성 과정에서 recommended defaults를 기준으로 프로젝트를 만들었으며, 현재는 `src` 디렉터리 없이 **루트에 `app/`이 위치하는 구조**를 사용합니다.

---

## 2. 기술 스택

- Next.js
- TypeScript
- App Router
- ESLint
- Tailwind CSS

---

## 3. 폴더 구조를 이렇게 나눈 이유

이 프로젝트는 단순 페이지 나열형 구조보다,  
**라우팅 / 재사용 UI / 도메인 로직 / 공통 유틸 / 타입**을 분리하는 것이 더 적합합니다.

ROMO의 핵심 기능은 다음 흐름을 중심으로 동작합니다.

- 인증
- 플랜 생성 및 조회
- 멤버 관리
- 지출 입력 및 상세 조회
- 정산 결과 확인 및 공유

따라서 프론트엔드도 아래 원칙으로 구조를 나누었습니다.

### 구조 분리 원칙

#### 1) `app/`
Next.js App Router 기준의 **페이지 라우팅 전용 영역**입니다.  
URL 경로와 레이아웃, 페이지 단위를 담당합니다.

#### 2) `components/`
여러 페이지에서 재사용 가능한 **UI 컴포넌트 모음**입니다.  
예: 버튼, 입력창, 카드, 헤더, 정산 카드, 영수증 미리보기 등

#### 3) `features/`
도메인 단위의 **비즈니스 로직 묶음**입니다.  
예: 인증, 플랜, 멤버, 지출, 정산 관련 API 호출 / 상태 가공 / 매퍼

#### 4) `stores/`
전역 상태 관리 영역입니다.  
예: 로그인 상태, 현재 플랜 정보, UI 상태

#### 5) `lib/`
공통적으로 사용하는 **유틸, API 클라이언트, 환경설정, 검증 로직**을 둡니다.

#### 6) `types/`
API 응답 타입과 프론트 도메인 타입, enum 성격의 타입을 분리해 관리합니다.

#### 7) `constants/`
문자열, 라벨, 메시지, 화면 상수 등 변경 가능성이 있는 고정값을 모아둡니다.

#### 8) `assets/`
아이콘, 이미지 등 정적 리소스를 저장합니다.

---

## 4. 현재 폴더 구조

```text
app/
components/
features/
stores/
hooks/
lib/
types/
constants/
assets/
```

조금 더 상세한 구조는 아래와 같습니다.

```text
app
├─ (auth)
│  ├─ login
│  └─ signup
├─ invite
│  └─ [token]
├─ me
│  ├─ notifications
│  └─ settings
├─ plans
│  ├─ new
│  └─ [planId]
│     ├─ expenses
│     ├─ members
│     ├─ settlement
│     ├─ share
│     └─ settings
├─ layout.tsx
├─ page.tsx
└─ not-found.tsx

components
├─ common
├─ expense
├─ layout
├─ plan
├─ receipt
├─ settlement
└─ ui

features
├─ auth
├─ expense
├─ member
├─ plan
└─ settlement

stores
hooks
lib
types
constants
assets
```

---

## 5. 이 구조의 장점

### 1) 페이지와 로직이 섞이지 않음
`app/`은 라우팅에 집중하고, 실제 로직은 `features/`로 분리하여 페이지 파일이 비대해지는 것을 막습니다.

### 2) 도메인 기준으로 확장 가능
ROMO는 `plan`, `member`, `expense`, `settlement` 도메인이 분명하기 때문에 기능이 늘어나도 위치가 명확합니다.

### 3) 재사용 UI 분리가 쉬움
공통 버튼, 입력창, 카드 등을 `components/`에 두면 중복 구현을 줄일 수 있습니다.

### 4) 타입 관리가 쉬움
API 응답 타입과 화면용 타입을 나누면 백엔드 응답이 바뀌어도 영향 범위를 줄일 수 있습니다.

### 5) 협업 시 파일 위치가 명확함
팀원이 기능을 추가하거나 수정할 때 어느 폴더를 봐야 하는지 빠르게 파악할 수 있습니다.

---

## 6. 라우팅 설계 의도

현재 라우팅은 사용자 흐름 중심으로 구성했습니다.

- `/` : 인트로 / 진입 페이지
- `/login` : 로그인
- `/signup` : 회원가입
- `/plans` : 플랜 목록
- `/plans/new` : 플랜 생성
- `/plans/[planId]` : 플랜 홈
- `/plans/[planId]/members` : 멤버 관리
- `/plans/[planId]/expenses/new` : 지출 등록
- `/plans/[planId]/expenses/[expenseId]` : 지출 상세
- `/plans/[planId]/expenses/[expenseId]/edit` : 지출 수정
- `/plans/[planId]/settlement` : 정산 결과
- `/plans/[planId]/share` : 공유 화면
- `/plans/[planId]/settings` : 플랜 설정
- `/invite/[token]` : 초대 링크 진입
- `/me` : 마이페이지

---

## 7. 앞으로의 작업 방향

현재는 **파일 구조와 라우트 뼈대 생성**까지 완료한 상태입니다.  
이후 작업은 아래 순서로 진행합니다.

1. 공통 레이아웃 정리
2. 글로벌 스타일 정리
3. 공통 UI 컴포넌트 작성
4. 페이지별 화면 껍데기 작성
5. API 타입 정의
6. feature 단위 로직 연결

---

## 8. 참고

이 구조는 ROMO 서비스의 핵심 도메인인 **플랜 / 멤버 / 지출 / 정산**을 프론트엔드에서도 일관되게 반영하기 위해 설계했습니다.  
페이지 단위 분리만으로는 이후 OCR 입력, 참여자 분배, 정산 계산 결과 표시 같은 기능이 커졌을 때 유지보수가 어려워질 수 있으므로, 초기에 도메인 기준 구조를 함께 적용했습니다.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
