-- 초기 약관 데이터 삽입 (중복 방지 로직 적용)
-- 개발용 초안: 실제 운영 전 법무 검토 필요
-- 필수: 서비스 이용약관
INSERT INTO terms (title, content, version, is_required, is_active, created_at)
SELECT '서비스 이용약관', '제1조 목적
본 약관은 RoMo가 제공하는 여행 및 외출 정산, 지출 기록, 영수증 인식, 여정 공유 서비스의 이용 조건과 절차, 회원과 RoMo의 권리·의무 및 책임 사항을 정합니다.

제2조 서비스의 내용
RoMo는 다음 기능을 제공합니다.
1. 회원가입, 로그인 및 소셜 로그인
2. 여행·외출 여정 생성, 수정, 삭제 및 초대 링크 공유
3. 동행자 관리, 게스트 조회, 참여자별 권한 관리
4. 영수증 사진 업로드 및 OCR 기반 지출 초안 생성
5. 지출 금액, 결제자, 부담자, 개인 지출, 공동 경비, 메모, 장소 정보 등록
6. 참여자별 부담 금액 계산, 최소 송금 경로 산출, 정산 결과 공유
7. 정산 변경 요청, 알림, 문의, 공지, FAQ 제공

제3조 회원의 의무
회원은 본인 또는 동행자의 정확한 정산을 위해 사실에 맞는 지출 정보를 입력해야 합니다. 타인의 계정, 초대 링크, 정산 내역을 부정하게 이용하거나 허위 지출, 악의적인 정산 변경 요청, 서비스 장애를 유발하는 행위를 해서는 안 됩니다.

제4조 OCR 및 자동 계산 결과
영수증 OCR 결과와 정산 계산 결과는 사용자가 입력하거나 확인한 정보를 바탕으로 생성되는 보조 자료입니다. 회원은 저장 전 금액, 결제자, 참여자, 항목, 장소 등 주요 내용을 확인해야 하며, RoMo는 사용자가 확정한 정보의 사실관계나 실제 송금 이행을 보증하지 않습니다.

제5조 초대 링크와 공유
회원이 생성한 여정 초대 링크 또는 정산 공유 링크를 받은 사람은 해당 링크가 허용하는 범위에서 정산 내역을 조회하거나 참여할 수 있습니다. 회원은 링크를 신뢰할 수 있는 대상에게만 공유해야 하며, 링크 공유로 인해 발생한 정보 열람에 대한 책임은 회원에게 있습니다.

제6조 송금 및 외부 앱 연동
RoMo는 정산 결과를 바탕으로 송금해야 할 금액, 수취인, 계좌 정보 등을 안내할 수 있으며, 토스·카카오페이 등 외부 앱 실행이나 클립보드 복사를 지원할 수 있습니다. 실제 송금, 취소, 환불, 착오 송금 문제는 회원과 송금 서비스 제공자 사이에서 처리됩니다.

제7조 서비스 변경 및 중단
RoMo는 서비스 개선, 보안 점검, 장애 대응, 외부 API 정책 변경, 운영상 필요에 따라 서비스의 전부 또는 일부를 변경하거나 일시 중단할 수 있습니다. 중요한 변경이 있는 경우 서비스 화면 또는 공지사항을 통해 안내합니다.

제8조 책임의 제한
RoMo는 천재지변, 네트워크 장애, 외부 인증·OCR·지도·송금 앱 등 제3자 서비스 장애, 회원의 입력 오류나 관리 소홀로 인한 손해에 대해 책임을 지지 않습니다. 단, RoMo의 고의 또는 중대한 과실이 있는 경우에는 관련 법령에 따릅니다.

제9조 탈퇴 및 이용 제한
회원은 언제든지 탈퇴를 요청할 수 있습니다. RoMo는 약관 위반, 부정 이용, 타인 권리 침해, 서비스 운영 방해가 확인된 회원에 대해 이용을 제한하거나 계정을 정지할 수 있습니다.

제10조 약관의 변경
RoMo는 관련 법령과 서비스 정책에 따라 본 약관을 변경할 수 있습니다. 변경된 약관은 적용일, 변경 사유와 함께 공지하며, 회원이 변경 후 서비스를 계속 이용하는 경우 변경 약관에 동의한 것으로 봅니다.', 'v1.0', true, true, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM terms WHERE title = '서비스 이용약관');

-- 필수: 개인정보 처리방침
INSERT INTO terms (title, content, version, is_required, is_active, created_at)
SELECT '개인정보 처리방침', '제1조 수집하는 개인정보
RoMo는 서비스 제공을 위해 다음 개인정보를 수집할 수 있습니다.
1. 회원가입 및 로그인 정보: 이메일, 비밀번호, 이름 또는 닉네임, 프로필 이미지, 소셜 로그인 제공자, 소셜 식별자
2. 서비스 이용 정보: 여정명, 여행 기간, 동행자 정보, 초대 링크, 지출 내역, 결제자, 부담자, 정산 결과, 메모, 문의 내용
3. 영수증 및 기록 정보: 영수증 이미지, OCR 추출 결과, 결제 일시, 가맹점명, 품목, 금액, 장소명, 위치 정보, 촬영 또는 등록 시각
4. 자동 생성 정보: 접속 기록, 쿠키, IP 주소, 기기 및 브라우저 정보, 인증 토큰, 알림 확인 기록

제2조 개인정보의 이용 목적
수집한 개인정보는 다음 목적에 이용합니다.
1. 회원 식별, 로그인 유지, 소셜 계정 연동, 부정 이용 방지
2. 여정 생성, 동행자 초대, 권한 관리, 지출 입력 및 수정
3. 영수증 OCR 처리, 지출 초안 생성, 정산 계산, 정산 결과 공유
4. 알림 발송, 공지사항 제공, 문의 응대, 서비스 장애 대응
5. 서비스 품질 개선, 통계 분석, 보안 및 운영 안정성 확보
6. 서비스 품질 향상을 위한 인공지능 모델의 학습, 개발 및 개선
(단, 가능한 경우 비식별화 또는 익명화된 정보를 활용)

제3조 위치 정보와 영수증 이미지 처리
회원이 위치 정보 제공 또는 영수증 사진 업로드를 선택한 경우, RoMo는 지출 장소 기록과 여정 타임라인 구성을 위해 위치 정보, 장소명, 영수증 이미지를 처리할 수 있습니다. OCR 결과는 자동 초안이며, 회원의 확인 및 수정 후 저장됩니다.

제4조 개인정보의 보관 및 파기
RoMo는 회원 탈퇴, 목적 달성, 보관 기간 만료 시 개인정보를 지체 없이 파기합니다. 다만 관계 법령에 따라 보관이 필요한 정보, 정산 분쟁 대응 또는 부정 이용 방지를 위해 필요한 최소 정보는 해당 기간 동안 보관할 수 있습니다.

제5조 개인정보의 제3자 제공
RoMo는 회원의 동의가 있거나 법령에 근거가 있는 경우를 제외하고 개인정보를 제3자에게 제공하지 않습니다. 다만 회원이 초대 링크 또는 정산 결과를 공유하는 경우, 여정명, 참여자명, 지출 및 정산 내역 등 공유 범위에 포함된 정보가 링크 수신자에게 공개될 수 있습니다.

제6조 개인정보 처리 위탁 및 외부 서비스
RoMo는 서비스 제공을 위해 소셜 로그인 제공자, OCR API, 알림·인프라·배포 서비스 등 외부 서비스를 이용할 수 있습니다. 이 경우 필요한 범위의 정보만 전달하며, 외부 서비스의 장애나 정책 변경에 따라 일부 기능이 제한될 수 있습니다.

제7조 이용자의 권리
회원은 본인의 개인정보 열람, 수정, 삭제, 처리 정지, 회원 탈퇴를 요청할 수 있습니다. 서비스 화면에서 직접 수정할 수 없는 정보는 문의 기능 또는 운영자 연락 수단을 통해 요청할 수 있습니다.

제8조 개인정보 보호 조치
RoMo는 개인정보 보호를 위해 접근 권한 관리, 인증 토큰 관리, 암호화가 필요한 정보의 보호, 로그 관리, 비인가 접근 방지 등 합리적인 기술적·관리적 조치를 취합니다.

제9조 고지 의무
본 개인정보 처리방침이 변경되는 경우 RoMo는 변경 내용과 적용일을 서비스 화면 또는 공지사항을 통해 안내합니다.', 'v1.0', true, true, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM terms WHERE title = '개인정보 처리방침');

-- 선택: 마케팅 정보 수신 동의
INSERT INTO terms (title, content, version, is_required, is_active, created_at)
SELECT '마케팅 정보 수신 동의', '제1조 수신 동의 항목
회원은 RoMo가 제공하는 이벤트, 업데이트, 신규 기능, 혜택, 설문, 서비스 활용 팁 등 마케팅 정보를 이메일, 앱 내 알림, 웹 푸시 또는 서비스 화면을 통해 수신하는 데 동의할 수 있습니다.

제2조 활용 정보
RoMo는 회원의 서비스 이용 이력, 여정 생성 여부, 정산 기능 이용 여부, 알림 확인 여부 등 최소한의 이용 정보를 바탕으로 더 적합한 안내를 제공할 수 있습니다. 민감한 지출 상세 내역이나 영수증 이미지를 마케팅 목적으로 공개하지 않습니다.

제3조 동의 거부 및 철회
마케팅 정보 수신 동의는 선택 사항이며, 동의하지 않아도 회원가입과 기본 서비스 이용에는 제한이 없습니다. 회원은 언제든지 설정 화면 또는 문의를 통해 수신 동의를 철회할 수 있습니다.

제4조 보관 및 이용 기간
마케팅 정보 수신 동의 내역은 동의 철회 또는 회원 탈퇴 시까지 보관·이용됩니다. 단, 동의 여부 증빙이 필요한 경우 관련 법령이 허용하는 범위에서 일정 기간 보관할 수 있습니다.', 'v1.0', false, true, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM terms WHERE title = '마케팅 정보 수신 동의');

-- FAQ 초기 데이터
-- 기존 카테고리 제약 조건 삭제 (신규 카테고리 추가 허용)
        ALTER TABLE faqs DROP CONSTRAINT IF EXISTS faqs_category_check;

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'PLAN', '초대 링크가 만료되었다고 떠요.', '초대 링크는 보안을 위해 생성 후 일정 시간이 지나면 만료될 수 있습니다. 방장(플랜 생성자)에게 새로운 초대 링크를 요청하거나, 방장이 직접 멤버 관리 메뉴에서 멤버를 추가해달라고 요청해 주세요.', 1, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '초대 링크가 만료되었다고 떠요.');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'SETTLEMENT', '정산 로직이 어떻게 되나요?', 'RoMo는 참여자 간의 송금 횟수를 최소화하는 "최소 송금 경로" 알고리즘을 사용합니다. 각 멤버가 결제한 총액과 실제 부담해야 할 금액의 차액을 계산하여, 가장 효율적으로 돈을 주고받을 수 있는 경로를 자동으로 산출해 드립니다.', 2, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '정산 로직이 어떻게 되나요?');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'EXPENSE', '영수증 인식이 정확하지 않아요.', '사진이 어둡거나 글자가 가려진 경우 OCR 인식이 어려울 수 있습니다. 이 경우 인식된 데이터를 직접 수정하거나, [직접 입력] 모드를 통해 세부 항목(품목명, 수량, 단가)을 보완하실 수 있습니다.', 3, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '영수증 인식이 정확하지 않아요.');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'EXPENSE', '개인 지출과 공유 지출의 차이가 무엇인가요?', '개인 지출(PERSONAL)은 여행 중 본인이 개별적으로 사용한 비용으로 정산 합계에서 제외됩니다. 공유 지출(SHARED)은 설정된 참여자들과 비용을 나누어 분담하는 지출로, 최종 정산 리포트에 포함되어 계산됩니다.', 4, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '개인 지출과 공유 지출의 차이가 무엇인가요?');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'SETTLEMENT', '정산이 완료된 후 내역을 수정하고 싶어요.', 'RoMo에서는 데이터 무결성을 위해 한 번 [정산 완료] 처리된 내역은 다시 수정하거나 정산 전 상태로 되돌릴 수 없습니다. 정산 확정 전 금액과 참여자를 반드시 확인해 주시기 바라며, 오기입된 내용이 있다면 새로운 지출 내역을 추가하여 금액을 상계 처리해 주셔야 합니다.', 5, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '정산이 완료된 후 내역을 수정하고 싶어요.');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'MEMBER', '회원가입을 하지 않은 친구도 정산에 포함할 수 있나요?', '네, 방장이 [게스트 멤버]로 등록하면 가입하지 않은 친구도 정산 대상에 포함할 수 있습니다. 단, 친구가 직접 내역을 수정하려면 회원가입 후 해당 플랜에 정식으로 초대되어야 합니다.', 6, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '회원가입을 하지 않은 친구도 정산에 포함할 수 있나요?');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'PLAN', '카테고리별로 지출 내역을 모아볼 수 있나요?', '네, 플랜 상세 페이지의 [통계] 탭에서 식비, 교통, 숙박 등 카테고리별 지출 비중을 차트로 한눈에 확인하실 수 있습니다.', 7, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '카테고리별로 지출 내역을 모아볼 수 있나요?');

-- INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
-- SELECT 'NOTIFICATION', '내가 포함된 지출이 등록되면 알림이 오나요?', '네, 다른 멤버가 나를 참여자로 설정하여 지출을 등록하거나 수정하면 실시간 푸시 알림을 통해 내용을 바로 확인하실 수 있습니다.', 8, true, NOW(), NOW()
-- WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '내가 포함된 지출이 등록되면 알림이 오나요?');

INSERT INTO faqs (category, question, answer, display_order, is_visible, created_at, updated_at)
SELECT 'SECURITY', '업로드한 영수증 사진은 안전하게 관리되나요?', '모든 영수증 이미지는 암호화된 저장소에 안전하게 보관되며 정산 목적 외에는 절대 사용되지 않습니다. 플랜을 삭제하시면 관련 지출 내역과 영수증 이미지도 함께 안전하게 파기됩니다.', 9, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = '업로드한 영수증 사진은 안전하게 관리되나요?');






