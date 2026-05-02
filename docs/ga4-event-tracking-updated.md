# GA4 이벤트 추적 문서

## 1. 문서 목적

이 문서는 RoMo 프론트엔드에 추가된 GA4 이벤트 추적 기준을 정리한다.

목표는 다음과 같다.

- 어떤 이벤트가 언제 전송되는지 팀원이 동일하게 이해한다.
- GA4 Realtime, DebugView, Network 탭에서 이벤트를 검증할 수 있다.
- 이벤트 파라미터에 개인정보성 데이터가 섞이지 않도록 기준을 명확히 한다.
- 이후 이벤트 추가/수정 시 기존 네이밍과 파라미터 기준을 유지한다.

---

## 2. GA4 연동 구조

### 2.1 기본 설치

GA4 기본 스크립트는 Next.js App Router의 root layout에서 로드한다.

- 측정 ID 환경변수: `NEXT_PUBLIC_GA_ID`
- GA 컴포넌트: `@next/third-parties/google`의 `GoogleAnalytics`
- `NEXT_PUBLIC_GA_ID`가 없으면 GA4를 로드하지 않는다.
- 운영/검증 환경에서는 `NEXT_PUBLIC_GA_ID`가 frontend build 단계에 주입되어야 한다. 로컬 예시 파일 반영 여부와 별개로, 실제 수집 확인 시에는 환경변수 주입 상태를 확인한다.

예상 동작:

| 환경변수 상태 | 동작 |
| --- | --- |
| `NEXT_PUBLIC_GA_ID` 있음 | GA4 스크립트 로드 및 page_view/event 수집 |
| `NEXT_PUBLIC_GA_ID` 없음 | GA4 미로드, 앱 기능은 정상 동작 |

### 2.2 이벤트 전송 유틸

커스텀 이벤트는 공통 유틸을 통해 전송한다.

```ts
import { trackEvent } from "@/lib/analytics";
```

`trackEvent()`는 다음을 방어한다.

- 서버 환경에서는 아무 동작도 하지 않는다.
- `window.gtag`가 없는 경우 아무 동작도 하지 않는다.
- GA4가 비활성화된 로컬/테스트 환경에서도 앱 기능에 영향을 주지 않는다.

---

## 3. 이벤트 네이밍 규칙

이벤트명과 파라미터명은 영어 `snake_case`를 사용한다.

예시:

```ts
trackEvent("complete_create_plan", {
  plan_type: "TRAVEL",
});
```

권장 기준:

- 이벤트명: 영어 `snake_case`
- 파라미터명: 영어 `snake_case`
- GA4 페이지 title: 한글 화면명 사용 가능
- 사용자 입력값은 이벤트명/파라미터에 포함하지 않음

---

## 4. 개인정보/민감정보 전송 금지 기준

GA4 이벤트 파라미터에는 아래 값을 절대 포함하지 않는다.

| 금지 데이터 | 예시 |
| --- | --- |
| 사용자 식별 정보 | `userId`, `memberId`, 이메일, 사용자명, 닉네임 |
| 인증/초대 정보 | access token, refresh token, invite token 원문 |
| 제목/이름 | 플랜 제목, 지출 제목, 가게명, 품목명 |
| 금액 | 실제 결제 금액, 할인 금액, 송금 금액, 예산 금액 |
| 계좌 정보 | 은행명, 계좌번호, 예금주 |
| 파일/OCR 정보 | 영수증 파일명, receipt key, S3 key, OCR jobId, OCR raw data |
| 날짜 원문 | 선택 날짜 배열, 지출 날짜 원문 |
| 텍스트 원문 | 복사 텍스트, 공유 텍스트, 에러 메시지 원문 |

허용되는 값은 아래처럼 비식별 요약값이다.

- 타입: `plan_type`, `expense_type`, `settlement_type`
- 상태: `plan_status`, `is_settled`, `plan_closed`
- 개수: `member_count`, `item_count`, `transfer_count`, `selected_date_count`
- 여부: `has_receipt`, `has_discount`, `include_account`, `is_owner`
- 분류: `source_type`, `entry_point`, `scope`, `reason`

---

## 5. 전체 이벤트 목록

## 5.1 Auth / Invite 이벤트

| 이벤트명 | 발생 조건 | 주요 파라미터 | 금지/주의 |
| --- | --- | --- | --- |
| `login` | 이메일 로그인 성공 후 `getMe()` 및 `setUser()` 성공 뒤, 라우팅 전 | `method: "email"` | 이메일, 토큰 전송 금지 |
| `click_social_login` | 소셜 로그인 버튼 클릭 후 OAuth URL 이동 직전 | `provider` | 실제 로그인 성공 이벤트 아님 |
| `send_signup_email_code` | 이메일 중복 확인 및 인증번호 발송 API 성공 후 | 없음 | 이메일 전송 금지 |
| `verify_signup_email` | 이메일 인증 확인 API 성공 후 | 없음 | 인증번호 전송 금지 |
| `sign_up` | 회원가입 API 성공 후 `/login` 이동 전 | `method: "email"` | 이메일, 사용자명, 비밀번호 전송 금지 |
| `view_invite` | 초대 preview API 성공 후, token 단위 1회 | `plan_status`, `plan_type`, `active_member_count` | invite token, 플랜명 전송 금지 |
| `click_invite_login` | 초대 화면에서 로그인 이동 버튼 클릭 시 | 없음 | 라우팅 전 전송 |
| `click_invite_preview` | 초대 화면에서 플랜 미리보기 버튼 클릭 시 | 없음 | 라우팅 전 전송 |
| `complete_join_plan` | 초대 참여 API 성공 후 플랜 상세 이동 전 | `used_temp_member` | 사용자 정보, invite token 전송 금지 |

### Auth / Invite 퍼널

```text
view_invite
→ click_invite_login
→ login
→ complete_join_plan
```

```text
send_signup_email_code
→ verify_signup_email
→ sign_up
```

---

## 5.2 Plan 이벤트

| 이벤트명 | 발생 조건 | 주요 파라미터 | 금지/주의 |
| --- | --- | --- | --- |
| `start_create_plan` | 플랜 생성 버튼 클릭 후 `/plans/new` 이동 전 | `entry_point: "plans_header" | "empty_state"` | 사용자 ID 전송 금지 |
| `click_plan_card` | 플랜 카드 클릭 후 상세 이동 전 | `plan_type`, `plan_status`, `member_count`, `has_thumbnail` | `planId`, 플랜명 전송 금지 |
| `select_plan_type` | 기존 타입과 다른 플랜 타입 선택 시 | `plan_type` | 반복 클릭 중복 최소화 |
| `next_create_plan_step` | 단계 검증 통과 후 다음 단계 이동 직전 | `from_step`, `to_step`, `plan_type` | 검증 실패 시 전송 금지 |
| `complete_create_plan` | 플랜 생성 API 성공 후 목록 이동 전 | `plan_type`, `member_count`, `use_shared_fund`, `has_budget`, `allow_personal_expense`, `allow_link_access` | 플랜 제목, 날짜, 실제 예산 금액, `planId` 전송 금지 |
| `open_plan_share_sheet` | 플랜 상세에서 공유 시트 열기 클릭 시 | `plan_status`, `is_owner` | `planId`, 플랜명 전송 금지 |
| `open_member_sheet` | 멤버 관리 시트 열기 클릭 시 | `is_owner` | 멤버 식별자 전송 금지 |
| `start_create_expense` | 플랜 상세에서 기록 추가 클릭 후 지출 등록 이동 전 | `entry_point`, `plan_status`, `shared_budget_enabled` | `planId`, 플랜명 전송 금지 |
| `change_plan_tab` | 플랜 상세에서 다른 탭으로 전환 시 | `tab` | 동일 탭 반복 클릭 중복 방지 |
| `copy_plan_link` | 플랜 링크 복사 성공 후 | 없음 | URL 원문 전송 금지 |
| `share_plan_link` | Web Share API로 플랜 링크 공유 성공 후 | `share_method: "web_share"` | 공유 취소 시 전송 금지 |
| `create_invite_link` | 사용자 동작 기반 초대 링크 발급/재발급 API 성공 후 | `force_reissue` | 공유 시트 오픈 시 자동 prefetch 경로에서는 전송하지 않음. 사용자가 초대 링크 복사/재발급 등 명시적 액션을 수행했고 그 과정에서 API가 실제 호출되어 성공한 경우에만 전송. URL/token 전송 금지 |
| `copy_invite_link` | 초대 링크 복사 성공 후 | `force_reissue` | 초대 URL/token 원문 전송 금지 |

### Plan 퍼널

```text
start_create_plan
→ select_plan_type
→ next_create_plan_step
→ complete_create_plan
```

```text
click_plan_card
→ open_plan_share_sheet
→ create_invite_link
→ copy_invite_link
```

```text
click_plan_card
→ start_create_expense
```

---

## 5.3 Expense / OCR 이벤트

| 이벤트명 | 발생 조건 | 주요 파라미터 | 금지/주의 |
| --- | --- | --- | --- |
| `open_receipt_scan_sheet` | 영수증 스캔 버튼 클릭 후 시트 열기 전 | `is_mobile` | 사용자/플랜 식별자 전송 금지 |
| `select_receipt_source` | 카메라 또는 갤러리 선택 input 실행 직전 | `source: "camera" | "gallery"`, `is_mobile` | 실제 촬영/파일 선택 성공 이벤트 아님 |
| `select_receipt_file` | 파일 input change 후 실제 파일이 있을 때 | `file_type` | 파일명, 파일 크기 전송 금지 |
| `start_receipt_ocr` | 선택 파일 검증 통과 후 OCR 분석 시작 전 | `source: "receipt_scan"` | 파일명, `planId` 전송 금지 |
| `complete_receipt_upload` | 임시 영수증 업로드 API 성공 후 | 없음 | receipt key, S3 key, URL 전송 금지 |
| `request_receipt_ocr` | OCR 요청 API 성공 후 | 없음 | OCR jobId 전송 금지 |
| `complete_receipt_ocr` | OCR 결과 draft 생성 성공 후 | `has_items`, `item_count`, `has_discount`, `has_category` | OCR raw data, 품목명, 금액 전송 금지 |
| `fail_receipt_ocr` | OCR 업로드/요청/처리 실패 경로 | `reason` | error.message 원문 전송 금지 |
| `confirm_receipt_ocr` | 사용자가 OCR 결과를 실제 폼에 반영한 뒤 | `item_count`, `has_discount`, `has_category` | OCR 결과를 닫기만 한 경우 전송 금지 |
| `complete_create_expense` | 지출 생성 API 성공 후 라우팅 전 | `source_type`, `expense_type`, `category`, `payer_count`, `participant_count`, `item_count`, `has_receipt`, `has_discount`, `is_private` | 지출 제목, 가게명, 품목명, 금액, `planId`, `expenseId` 전송 금지 |
| `start_edit_expense` | 지출 상세에서 수정 모드 진입 버튼 클릭 시 | `expense_type`, `category`, `item_count`, `is_settled` | 지출 식별자/금액 전송 금지 |
| `complete_edit_expense` | 지출 수정 API 성공 후 | `expense_type`, `category`, `item_count` | 실제 금액, 지출 제목 전송 금지 |
| `delete_expense` | 지출 삭제 API 성공 후 라우팅 전 | 없음 | `expenseId`, `planId` 전송 금지 |

### Expense / OCR 퍼널

```text
open_receipt_scan_sheet
→ select_receipt_source
→ select_receipt_file
→ start_receipt_ocr
→ complete_receipt_upload
→ request_receipt_ocr
→ complete_receipt_ocr
→ confirm_receipt_ocr
→ complete_create_expense
```

```text
start_edit_expense
→ complete_edit_expense
```

---

## 5.4 Settlement 이벤트

| 이벤트명 | 발생 조건 | 주요 파라미터 | 금지/주의 |
| --- | --- | --- | --- |
| `view_settlement` | 정산 날짜 요약 조회 성공 후, plan 단위 1회 | `unsettled_date_count`, `completed_date_count` | `planId`, 날짜 원문, 금액 전송 금지 |
| `start_settlement_preview` | 선택 날짜 검증 통과 후 계산 API 호출 전 | `settlement_type`, `selected_date_count` | 검증 실패 시 전송 금지 |
| `complete_settlement_preview` | 정산 계산 API 성공 후 | `settlement_type`, `transfer_count`, `member_count` | 멤버 ID, 이름, 계좌, 금액 전송 금지 |
| `complete_settlement` | 정산 확정 API 성공 후 | `settlement_type`, `selected_date_count`, `plan_closed` | 날짜 원문, 금액, `planId` 전송 금지 |
| `cancel_mid_settlement` | 중간 정산 취소 API 성공 후 | 없음 | 실패 시 전송 금지 |
| `cancel_final_settlement` | 최종 정산 취소 API 성공 후 | 없음 | 실패 시 전송 금지 |
| `copy_transfer` | 개별/내 송금/전체 정산 결과 복사 성공 후 | `scope`, `include_account`, `transfer_count` | 복사 텍스트, 계좌번호, 금액 전송 금지 |
| `share_settlement` | Web Share API로 정산 결과 공유 성공 후 | `scope`, `include_account` | 공유 취소 시 전송 금지 |
| `share_settlement_fallback_copy` | Web Share 미지원/실패 후 복사 fallback 성공 시 | `scope`, `include_account` | 공유/복사 텍스트 원문 전송 금지 |

### Settlement 퍼널

```text
view_settlement
→ start_settlement_preview
→ complete_settlement_preview
→ complete_settlement
→ copy_transfer 또는 share_settlement
```

---

## 6. GA4 검증 시나리오

## 6.1 사전 조건

GA4 검증 전 아래 조건을 확인한다.

1. `NEXT_PUBLIC_GA_ID`가 설정되어 있어야 한다.
2. Docker 환경에서는 `NEXT_PUBLIC_GA_ID`가 frontend build 단계에 전달되어야 한다.
3. env 변경 후에는 프론트엔드 dev server 또는 Docker container를 재시작/재빌드해야 한다.
4. 광고 차단 확장 프로그램은 비활성화한다.
5. 브라우저 개발자도구 Network 탭은 `All` 필터로 확인한다.
6. Web Share 관련 이벤트는 브라우저 지원 여부에 따라 확인 가능한 이벤트가 달라질 수 있다.

---

## 6.2 Network 탭 기본 확인

브라우저 개발자도구 Network 탭에서 아래 키워드로 검색한다.

```text
googletagmanager
google-analytics
collect
g/collect
```

정상이라면 아래 유형의 요청이 보인다.

```text
https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX
https://www.google-analytics.com/g/collect
```

커스텀 이벤트는 `collect` 요청의 Query String 또는 Payload에서 확인한다.

대표 확인 값:

```text
en=login
en=view_invite
en=start_create_plan
en=complete_create_expense
en=complete_settlement
```

---

## 6.3 GA4 Realtime 확인

GA4 콘솔에서 아래 경로로 진입한다.

```text
보고서 → 실시간
```

확인 항목:

- 현재 접속자가 잡히는지 확인한다.
- page_view가 잡히는지 확인한다.
- 사용자 행동 후 커스텀 이벤트가 표시되는지 확인한다.

Realtime에는 몇 초에서 수십 초의 지연이 있을 수 있다.

---

## 6.4 Auth / Invite 검증 시나리오

| 단계 | 사용자 행동 | 기대 이벤트 |
| --- | --- | --- |
| 1 | 초대 링크 접속 | `view_invite` |
| 2 | 초대 화면에서 로그인하고 참여하기 클릭 | `click_invite_login` |
| 3 | 이메일 로그인 성공 | `login` |
| 4 | 초대 참여 완료 | `complete_join_plan` |
| 5 | 소셜 로그인 버튼 클릭 | `click_social_login` |
| 6 | 회원가입 인증번호 발송 성공 | `send_signup_email_code` |
| 7 | 이메일 인증 성공 | `verify_signup_email` |
| 8 | 회원가입 완료 | `sign_up` |

주의:

- 로그인 실패 시 `login`이 찍히면 안 된다.
- 회원가입 실패 시 `sign_up`이 찍히면 안 된다.
- 초대 preview API 실패 시 `view_invite`가 찍히면 안 된다.

---

## 6.5 Plan 검증 시나리오

| 단계 | 사용자 행동 | 기대 이벤트 |
| --- | --- | --- |
| 1 | `/plans`에서 생성 버튼 클릭 | `start_create_plan` |
| 2 | 플랜 타입 선택 | `select_plan_type` |
| 3 | 생성 단계 다음 버튼 클릭 | `next_create_plan_step` |
| 4 | 플랜 생성 완료 | `complete_create_plan` |
| 5 | 플랜 카드 클릭 | `click_plan_card` |
| 6 | 플랜 상세에서 공유 버튼 클릭 | `open_plan_share_sheet` |
| 7 | 플랜 링크 복사 성공 | `copy_plan_link` |
| 8 | 초대 링크 발급/재발급 성공 | `create_invite_link` |
| 9 | 초대 링크 복사 성공 | `copy_invite_link` |
| 10 | 기록 추가 클릭 | `start_create_expense` |
| 11 | 플랜 상세 탭 전환 | `change_plan_tab` |

주의:

- 플랜 생성 검증 실패 시 `next_create_plan_step`, `complete_create_plan`이 찍히면 안 된다.
- 공유/복사 실패 시 `copy_plan_link`, `copy_invite_link`, `share_plan_link`가 찍히면 안 된다.
- `create_invite_link`는 공유 시트 오픈 시 자동 prefetch에서는 전송하지 않고, 사용자 액션으로 초대 링크 발급/재발급 API가 실제 호출되어 성공한 경우에만 전송한다.
- `share_plan_link`는 Web Share API 지원 브라우저에서 공유가 성공한 경우에만 확인할 수 있다. Web Share 미지원 환경에서는 플랜 링크 복사 흐름(`copy_plan_link`)을 확인한다.
- 사용자가 공유창을 열었다가 취소한 경우 `share_plan_link`가 찍히면 안 된다.

---

## 6.6 Expense / OCR 검증 시나리오

사전 조건:

- 영수증 이미지 파일이 필요하다.
- OCR API와 SSE 연결이 정상 동작하는 환경이어야 한다.
- `complete_receipt_ocr`는 OCR 결과를 화면용 draft로 생성하는 데 성공했을 때 전송된다.
- `fail_receipt_ocr`는 업로드/요청/처리 실패 경로에서 전송된다. SSE 연결 자체의 `onError`는 OCR 실패 완료 신호로 보지 않는다.

| 단계 | 사용자 행동 | 기대 이벤트 |
| --- | --- | --- |
| 1 | 영수증 스캔 버튼 클릭 | `open_receipt_scan_sheet` |
| 2 | 카메라 또는 갤러리 선택 | `select_receipt_source` |
| 3 | 파일 선택 완료 | `select_receipt_file` |
| 4 | OCR 분석 시작 | `start_receipt_ocr` |
| 5 | 임시 영수증 업로드 성공 | `complete_receipt_upload` |
| 6 | OCR 요청 성공 | `request_receipt_ocr` |
| 7 | OCR 결과 수신 성공 | `complete_receipt_ocr` |
| 8 | OCR 결과 폼 반영 | `confirm_receipt_ocr` |
| 9 | 지출 생성 완료 | `complete_create_expense` |
| 10 | 수정하기 클릭 | `start_edit_expense` |
| 11 | 지출 수정 저장 성공 | `complete_edit_expense` |
| 12 | 지출 삭제 성공 | `delete_expense` |

실패 시나리오:

| 실패 상황 | 기대 이벤트 |
| --- | --- |
| 업로드 실패 | `fail_receipt_ocr` with `reason: "upload_failed"` |
| OCR 요청 실패 | `fail_receipt_ocr` with `reason: "request_failed"` |
| OCR 처리 실패 | `fail_receipt_ocr` with `reason: "ocr_failed"` |

주의:

- 파일 선택 취소 시 `select_receipt_file`이 찍히면 안 된다.
- OCR 결과를 닫기만 한 경우 `confirm_receipt_ocr`이 찍히면 안 된다.
- SSE 연결 에러만으로 `fail_receipt_ocr`을 과다 전송하지 않는다.

---

## 6.7 Settlement 검증 시나리오

사전 조건:

- `complete_settlement` 검증에는 정산 가능한 미정산 `SHARED` 지출 데이터와 owner 권한이 필요하다.
- `cancel_mid_settlement`, `cancel_final_settlement` 검증에는 이미 완료된 중간/최종 정산 데이터와 owner 권한이 필요하다.
- `copy_transfer`, `share_settlement` 검증에는 정산 미리보기 결과에 transfer 데이터가 필요하다.
- `share_settlement`는 Web Share API 지원 브라우저에서 공유가 성공한 경우에만 확인할 수 있다.
- Web Share 미지원 또는 fallback 환경에서는 `share_settlement_fallback_copy`를 확인한다.

| 단계 | 사용자 행동 | 기대 이벤트 |
| --- | --- | --- |
| 1 | 정산 화면 진입 후 날짜 요약 조회 성공 | `view_settlement` |
| 2 | 정산 미리보기/계산 버튼 클릭 | `start_settlement_preview` |
| 3 | 정산 계산 API 성공 | `complete_settlement_preview` |
| 4 | 정산 확정 API 성공 | `complete_settlement` |
| 5 | 중간 정산 취소 성공 | `cancel_mid_settlement` |
| 6 | 최종 정산 취소 성공 | `cancel_final_settlement` |
| 7 | 개별/내 송금/전체 결과 복사 성공 | `copy_transfer` |
| 8 | Web Share 공유 성공 | `share_settlement` |
| 9 | Web Share fallback 복사 성공 | `share_settlement_fallback_copy` |

주의:

- 선택 날짜 검증 실패 시 `start_settlement_preview`가 찍히면 안 된다.
- 공유창을 열었다가 사용자가 취소한 경우 `share_settlement`가 찍히면 안 된다.
- 복사 실패 시 `copy_transfer`가 찍히면 안 된다.
- Web Share 미지원 환경 또는 fallback 복사 성공 시에는 `share_settlement`가 아니라 `share_settlement_fallback_copy`를 확인한다.
- 정산 확정/취소 이벤트는 owner 권한과 사전 데이터 조건을 만족해야 검증할 수 있다.

---

## 7. page title 검증

GA4 페이지/화면 보고서에서 화면이 `RoMo`로만 뭉쳐 보이지 않도록 주요 라우트에 title을 설정한다.

검증 예시:

| 라우트 | 기대 title |
| --- | --- |
| `/login` | `로그인 | RoMo` |
| `/signup` | `회원가입 | RoMo` |
| `/invite/[token]` | `초대 링크 | RoMo` |
| `/invite/[token]/overview` | `초대 미리보기 | RoMo` |
| `/plans` | `플랜 목록 | RoMo` |
| `/plans/new` | `플랜 생성 | RoMo` |
| `/plans/[planId]` | `플랜 상세 | RoMo` |
| `/plans/[planId]/expenses/new` | `지출 등록 | RoMo` |
| `/plans/[planId]/expenses/[expenseId]` | `지출 상세 | RoMo` |
| `/plans/[planId]/settlement` | `정산 | RoMo` |
| `/me` | `마이페이지 | RoMo` |
| `/faq` | `자주 묻는 질문 | RoMo` |

주의:

- 플랜명, 지출명, 사용자명, token, ID 값은 title에 포함하지 않는다.

---

## 8. 운영 확인 체크리스트

배포 후 아래 항목을 확인한다.

- [ ] `NEXT_PUBLIC_GA_ID`가 frontend build 단계에 주입된다.
- [ ] Network 탭에서 `googletagmanager` 요청이 보인다.
- [ ] Network 탭에서 `g/collect` 또는 `collect` 요청이 보인다.
- [ ] GA4 Realtime에서 page_view가 잡힌다.
- [ ] Auth / Invite 이벤트가 수집된다.
- [ ] Plan 이벤트가 수집된다.
- [ ] Expense / OCR 이벤트가 수집된다.
- [ ] Settlement 이벤트가 수집된다.
- [ ] 브라우저 콘솔에 CSP 차단 에러가 없다.
- [ ] 광고 차단 확장 프로그램을 끈 환경에서 정상 수집된다.
- [ ] 개인정보성 파라미터가 GA 요청에 포함되지 않는다.

---

## 9. 이벤트 추가/수정 시 기준

새 이벤트를 추가할 때는 아래 기준을 따른다.

1. 이벤트는 의사결정에 활용 가능한 행동에만 추가한다.
2. 단순 hover, focus, input blur 같은 저가치 이벤트는 추가하지 않는다.
3. 성공 이벤트는 API 성공 후에만 전송한다.
4. 실패 이벤트는 실패 경로에서만 전송한다.
5. 자동 렌더링/초기화에는 이벤트를 전송하지 않는다.
6. 사용자 입력값과 식별자는 전송하지 않는다.
7. 실제 금액/계좌/토큰/제목/텍스트 원문은 전송하지 않는다.
8. 동일 이벤트가 StrictMode나 재조회로 과다 집계될 수 있으면 `useRef` 등으로 가드한다.
9. 이벤트명과 파라미터명은 영어 `snake_case`를 사용한다.
10. GA4 확인이 필요한 변경은 Network와 Realtime으로 검증한다.
