# Nginx Technical Design
## 1. 목적

이 문서는 현재 프로젝트의 Nginx 구성 목적, 최근 변경 사항, 운영상 영향, 그리고 후속 TODO를 정리한 기술 설계 문서다.

현재 Nginx는 다음 역할을 맡는다.

- `frontend` 서비스로의 reverse proxy
- `backend` 서비스로의 reverse proxy
- 배포 환경에서 HTTPS 종료
- 배포 환경에서 blue-green 백엔드 라우팅 진입점 제공
- 간단한 health check endpoint 제공

즉, 이 레이어는 단순 웹서버가 아니라 트래픽 진입점이자 서비스 전환 지점이다.

## 2. 현재 구성 파일

- `nginx.conf`: 공통 HTTP 엔진 설정과 `conf.d/*.conf` include
- `conf.d/app.conf`: 로컬 또는 일반 Docker 환경용 라우팅
- `deploy.conf.d/app.conf`: 배포 환경용 HTTPS 및 blue-green 진입 라우팅
- `deploy.conf.d/active-backend.inc`: 현재 활성화된 백엔드 타깃 지정

## 3. 최근 반영 사항

### 3.1 DNS 재해석 적용 완료

현재 `frontend`, `backend` upstream 모두 Docker DNS 재해석 방식으로 전환했다.

적용 목적은 컨테이너 재생성 이후에도 Nginx가 이전 IP를 오래 붙잡는 문제를 줄이기 위함이다.

반영 내용:

- `resolver 127.0.0.11 valid=30s ipv6=off;` 추가
- 정적 `upstream` 기반 라우팅 일부 제거
- `proxy_pass http://service:port;` 를 변수 기반 `proxy_pass $...;` 로 전환
- 배포용 `active-backend.inc` 도 동일한 방식으로 조정

현재 상태:

- `frontend`: DNS 재해석 적용 완료
- `backend`: DNS 재해석 적용 완료
- `deploy active backend`: blue-green 대상 유지 + DNS 재해석 방식 적용 완료

### 3.2 변경 이유

기존 방식은 다음과 같은 운영 리스크가 있었다.

- 컨테이너가 재기동되면 IP가 바뀔 수 있음
- Nginx가 오래된 upstream 주소를 계속 사용할 수 있음
- 그 결과 간헐적인 `502 Bad Gateway`, `504 Gateway Timeout`, 또는 연결 실패가 발생할 수 있음

이 문제는 Jenkins 배포, Docker 재시작, blue-green 스위칭이 있는 환경에서 더 자주 드러난다.

## 4. 왜 이 작업이 필요한가

### 4.1 컨테이너 기반 운영 환경의 특성

Docker Compose 기반 환경에서는 서비스 이름은 유지되더라도 실제 컨테이너 IP는 언제든 바뀔 수 있다.

예:

- `frontend` 컨테이너 재배포
- `backend-blue` 또는 `backend-green` 교체
- 장애 복구를 위한 컨테이너 재생성

운영자는 여전히 `frontend`, `backend-blue`, `backend-green` 같은 서비스 이름으로 접근하지만, Nginx가 내부적으로 들고 있는 IP가 갱신되지 않으면 서비스 이름이 의미를 잃는다.

### 4.2 blue-green 구조와의 관계

배포 환경에서는 `active-backend.inc` 가 현재 활성 백엔드를 결정한다.

예를 들어:

- 평소에는 `backend-blue`
- 전환 시점에는 `backend-green`

이 구조에서는 대상 백엔드 이름 자체를 바꾸는 것뿐 아니라, 그 이름이 가리키는 실제 컨테이너 주소를 Nginx가 정상적으로 다시 해석해야 한다.

즉 blue-green 운영에서는 "어느 백엔드로 보낼지"와 "그 백엔드 이름을 올바른 IP로 다시 해석할지"가 둘 다 중요하다.

## 5. 변경의 영향

### 5.1 기대 효과

- 컨테이너 재배포 후 stale upstream IP 문제 감소
- 프론트엔드 교체 시 간헐적 프록시 실패 감소
- 백엔드 교체 및 blue-green 전환 시 라우팅 안정성 향상
- 운영자가 수동으로 Nginx 재시작해야 하는 빈도 감소 가능

### 5.2 주의 사항

- `resolver 127.0.0.11` 은 Docker 내장 DNS 전제다
- 따라서 이 설정은 Docker 네트워크 내부의 Nginx 컨테이너에서 동작해야 한다
- 호스트 OS에서 직접 띄운 Nginx에 같은 설정을 그대로 쓰면 환경이 다를 수 있다

### 5.3 성능 영향

이 변경은 성능 최적화가 아니라 안정성 최적화에 가깝다.

영향은 일반적으로 크지 않지만, 이름 해석이 요청 경로에 들어가므로 다음을 같이 봐야 한다.

- DNS 재해석 주기
- 컨테이너 이름 해석 실패 시 fallback 여부
- 장애 시 에러 로그 증가 여부


## 6. 현재 Nginx 최적화 우선순위

### 우선순위 1. 업스트림 안정화

이유:

- 현재 운영 문제에서 가장 직접적인 장애 원인 후보는 stale upstream 주소다
- 재배포와 blue-green 구조가 이미 존재하므로 우선순위가 가장 높다

현재 상태:

- DNS 재해석 반영 완료

추가 검토:

- backend 관련 timeout과 health endpoint 연계 여부 확인

### 우선순위 2. 프록시 timeout 및 buffering 조정

이유:

- 백엔드 응답 지연, 빌드 직후 워밍업, SSE, 대용량 응답에서 기본값만으로는 부족할 수 있다
- 장애가 났을 때 원인이 애플리케이션인지 프록시 타임아웃인지 구분하기 어려워진다

예상 작업:

- `proxy_connect_timeout`
- `proxy_read_timeout`
- `proxy_send_timeout`
- 필요 시 `proxy_buffering` 조정

예상 효과:

- 느린 초기 응답에서 불필요한 504 감소
- 장시간 연결이 필요한 엔드포인트 안정성 향상

### 우선순위 3. 로그와 관측성 정리

이유:

- 현재처럼 Jenkins, 배포, 프록시, 애플리케이션 문제가 섞이면 원인 추적 속도가 느려진다
- upstream 주소, 응답 시간, 상태 코드를 access log에서 바로 봐야 운영이 쉬워진다

예상 작업:

- access log format 커스터마이즈
- upstream 응답시간 필드 추가
- 요청 ID 또는 trace 헤더 연동 검토

예상 효과:

- 장애 분석 시간 단축
- 배포 직후 문제 재현 시 원인 파악 속도 향상

### 우선순위 4. 보안 헤더 및 TLS 설정 정리

이유:

- 배포 환경에서는 HTTPS를 쓰고 있지만 보안 헤더가 아직 충분히 정리되지 않았다
- 브라우저 기반 서비스에서는 기본 보안 헤더만으로도 위험면이 줄어든다

예상 작업:

- `Strict-Transport-Security`
- `X-Content-Type-Options`
- `X-Frame-Options`
- `Referrer-Policy`

예상 효과:

- 기본 웹 보안 수준 향상
- 운영 환경 표준화

### 우선순위 5. gzip 및 정적 캐시 최적화

이유:

- 체감 성능에는 효과가 있지만, 현재 구조에서는 안정성 이슈보다 후순위다
- 정적 자산의 응답 최적화는 프론트 배포 흐름이 안정화된 뒤 적용해도 늦지 않다

예상 작업:

- `gzip on`
- 정적 파일 캐시 헤더 추가
- immutable asset 캐시 정책 검토

예상 효과:

- 초기 로딩 시간 감소
- 대역폭 절감

## 7. 검증 포인트

DNS 재해석 변경 후에는 아래 항목을 확인해야 한다.

### 필수 확인

- Nginx 설정 문법 검사: `nginx -t`
- 컨테이너 재기동 후 `frontend` 프록시 정상 동작 확인
- 컨테이너 재기동 후 `backend` 프록시 정상 동작 확인
- blue-green 대상 변경 후 `/api` 요청 정상 전달 확인

### 권장 확인

- `/nginx-health` 응답 확인
- 배포 직후 access/error log 확인
- `502`, `504`, `host not found`, `no resolver defined` 로그 여부 확인

## 8. TODO

- [ ] Nginx 컨테이너 기준 `nginx -t` 검증 절차 문서화
- [ ] 배포 직후 smoke test 스크립트 정리
- [ ] `proxy_connect_timeout`, `proxy_read_timeout`, `proxy_send_timeout` 기본값 확정
- [ ] backend API 특성에 맞는 buffering 정책 검토
- [ ] access log format에 upstream 관련 필드 추가
- [ ] HTTPS 보안 헤더 추가
- [ ] gzip 및 정적 캐시 정책 추가
- [ ] blue-green 전환 절차와 `active-backend.inc` 갱신 규칙 문서화
- [ ] Jenkins 배포 단계에서 Nginx 설정 검증을 자동화할지 검토

## 9. 결론

이번 DNS 재해석 변경은 속도 튜닝보다 운영 안정성 확보를 위한 작업이다.

특히 이 프로젝트는 Jenkins 자동 배포, Docker 재기동, blue-green 백엔드 전환이 함께 존재하므로, Nginx가 컨테이너 이름을 안정적으로 다시 해석하도록 만드는 것이 우선이다.

현재 `frontend`, `backend`, 배포용 active backend 경로까지 같은 방향으로 맞춰져 있으며, 다음 단계는 timeout, 로그, 보안, 캐시 순으로 정리하는 것이 적절하다.
