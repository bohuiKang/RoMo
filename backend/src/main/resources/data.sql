-- 초기 약관 데이터 삽입 (중복 방지 로직 적용)
-- 개발용 후 삭제
-- 필수: 서비스 이용약관
INSERT INTO terms (title, content, version, is_required, is_active, created_at)
SELECT '서비스 이용약관', 'RoMo 서비스 이용 약관의 상세 내용입니다...', 'v1.0', true, true, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM terms WHERE title = '서비스 이용약관');

-- 필수: 개인정보 처리방침
INSERT INTO terms (title, content, version, is_required, is_active, created_at)
SELECT '개인정보 처리방침', '개인정보 처리방침의 상세 내용입니다...', 'v1.0', true, true, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM terms WHERE title = '개인정보 처리방침');

-- 선택: 마케팅 정보 수신 동의
INSERT INTO terms (title, content, version, is_required, is_active, created_at)
SELECT '마케팅 정보 수신 동의', '이벤트 및 혜택 알림 수신에 동의합니다...', 'v1.0', false, true, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM terms WHERE title = '마케팅 정보 수신 동의');

-- FAQ 초기 데이터
INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'ACCOUNT', '아이디를 잊어버렸어요.', '로그인 페이지의 [계정 찾기]를 이용하거나 고객센터로 문의주세요.', 1, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '아이디를 잊어버렸어요.');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'PAYMENT', '결제 수단은 어떤 게 있나요?', '현재 카드 결제와 계좌 이체를 지원하고 있습니다.', 2, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '결제 수단은 어떤 게 있나요?');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'SETTLEMENT', '정산은 언제 이루어지나요?', '여행이 종료된 후 24시간 이내에 최종 정산 리포트가 생성됩니다.', 3, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '정산은 언제 이루어지나요?');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'OTHER', '로모 서비스는 무료인가요?', '네, 기본적인 여행 정산 서비스는 모두 무료로 이용 가능합니다.', 4, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '로모 서비스는 무료인가요?');

