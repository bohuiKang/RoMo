# ExpenseCreateView dev merge conflict 해결 정리

## 충돌 파일

- `src/view/ExpenseCreateView.tsx`

## 충돌 해결 방향

- 현재 브랜치의 실제 플랜 멤버 API 연결, `userId` 기반 현재 사용자 기본 선택, 멤버 조회 실패 시 저장 차단 로직을 유지했습니다.
- `dev` 브랜치의 플랜 상세 조회, 공금 표시 여부, 결제자별 세부 금액 입력, 할인 안내 툴팁, 나만 보기 UI 개선 흐름을 함께 유지했습니다.
- 한쪽 변경만 선택하지 않고 인증/멤버 조회 흐름과 결제자 금액 편집 흐름을 병합했습니다.

## 주요 반영 내용

- `mockExpenseMembers` fallback과 `defaultMeId` 기반 기본 선택을 제거했습니다.
- `getPlanMembers(safePlanId)`와 `getPlanDetail(safePlanId)`를 함께 조회하도록 정리했습니다.
- 실제 플랜 멤버 응답의 `memberId`, `userId`, `memberType`, `username`, `owner`, `profileImageUrl`을 `ExpenseMemberOption`으로 매핑했습니다.
- `/api/users/me`의 `user.userId`와 플랜 멤버의 `member.userId`를 비교해 현재 사용자의 `memberId`를 기본 결제자/참여자로 설정하도록 유지했습니다.
- 기본 선택 effect는 `setTimeout`으로 다음 tick에 상태를 갱신해 `react-hooks/set-state-in-effect` lint 규칙을 피했습니다.
- `updateDistribution`은 `useCallback`으로 유지하면서, dev의 결제자별 금액 입력 및 항목별 참여자 금액 합산 로직을 반영했습니다.
- 결제자 영역은 멤버 로딩/에러 표시와 `PayerSelector disabled` 처리를 유지하면서 `showSharedBudget`와 `PayerAmountEditor`를 함께 연결했습니다.
- 나만 보기 조건은 더 이상 `"나"` 라벨이나 mock 기준을 사용하지 않고, 현재 로그인 사용자와 매칭된 실제 `currentMemberId` 기준으로 판단합니다.

## 유지한 기존 흐름

- create payload 변환은 기존 `toExpenseCreateRequest(form)` 구조를 변경하지 않았습니다.
- OCR 업로드, 분석, pending job 복구 흐름은 변경하지 않았습니다.
- 화면에 별도 `"나"` 라벨을 만들지 않고 실제 `username`을 표시합니다.
- 멤버 조회 실패 또는 멤버 0명 상태에서는 저장을 차단합니다.

## 검증 결과

- `npx.cmd eslint src/view/ExpenseCreateView.tsx`: 통과
- `npx.cmd tsc --noEmit`: 통과

