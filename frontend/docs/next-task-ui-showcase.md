# Next Task: UI Showcase Page

## 1. 작업 목적

다음 작업은 `/dev/ui` 공통 UI 쇼케이스 페이지를 추가하는 것이다.

현재 `src/components/layout`과 `src/components/ui`에 최소 공통 세트를 만들었지만, 아직 실제 화면에서 렌더링해 검증하지 않았다. `/dev/ui` 페이지는 제품 기능 페이지가 아니라, 공통 UI가 기본 상태와 변형 상태에서 깨지지 않는지 빠르게 확인하기 위한 개발용 화면이다.

## 2. 생성 예정 파일

- `src/app/dev/ui/page.tsx`

## 3. 사용할 컴포넌트

### Layout

- `AppShell`
- `PageContainer`
- `AppHeader`
- `BottomActionBar`

### UI

- `Button`
- `Input`
- `FormField`
- `Card`
- `Chip`
- `Avatar`
- `AvatarStack`

## 4. 확인할 UI 상태

### Button

- `primary`
- `secondary`
- `ghost`
- `outline`
- `disabled`
- `fullWidth`
- icon 포함 상태

### Input / FormField

- 기본 입력 상태
- placeholder 상태
- invalid 상태
- error 메시지
- hint 메시지

### Card

- 기본 카드 surface
- 카드 내부 여백 적용 예시

### Chip

- 기본 상태
- selected 상태
- 여러 개가 나열되는 상태

### Avatar / AvatarStack

- 이니셜 Avatar
- 여러 Avatar가 겹치는 상태
- 최대 표시 수를 초과한 `+N` 상태

### BottomActionBar

- 하단 CTA 배치
- 버튼이 화면 하단에 안정적으로 노출되는지 확인

## 5. 이번 작업에서 하지 않을 것

- Figma 로그인 화면 구현
- 실제 제품 화면 구현
- API 연결
- mock 데이터 구조 설계
- `SocialLoginButton` 추가
- `BottomNav` 추가
- `Tabs` 추가
- `BottomSheet` 추가
- 기존 `src/app/page.tsx` 변경

## 6. 확인 URL

개발 서버 실행 후 아래 URL에서 확인한다.

```text
http://localhost:3000/dev/ui
```

## 7. 작업 후 확인 기준

- `/dev/ui` 페이지가 정상 렌더링된다.
- 공통 UI의 기본 상태와 주요 변형 상태를 한 화면에서 확인할 수 있다.
- `npm run lint`가 통과한다.
- 제품 화면 구현에 영향을 주는 라우트나 기존 페이지를 변경하지 않는다.

## 8. 예상 커밋 메시지

```text
chore: add UI showcase page
```

## 9. 다음 작업

`/dev/ui`로 공통 UI를 확인한 뒤, 다음 작업은 Figma 기준 로그인 화면 구현이다.

예상 범위:

- `src/app/(auth)/login/page.tsx` 수정
- 필요 시 `src/components/auth/SocialLoginButton.tsx` 생성
- 실제 로그인 API 연결은 제외
- auth store 연결은 제외
