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
