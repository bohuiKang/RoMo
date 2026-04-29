# Jenkins Blue-Green Deploy

## 개요

현재 `gitlab-cd` Job의 `Deploy` 단계는 백엔드에 한해 blue-green 전환 방식으로 동작한다.

핵심 기준 파일:

- `infra/jenkins/Jenkinsfile`
- `infra/nginx/deploy.conf.d/active-backend.inc`
- `docker-compose.deploy.yml`

현재 구조에서 실제 트래픽 전환은 `nginx`가 담당하며, `active-backend.inc` 파일이 어느 백엔드로 `/api`, `/oauth2` 요청을 보낼지 결정한다.

예:

```nginx
set $backend_upstream http://backend-blue:8080;
proxy_pass $backend_upstream;
```

위 상태라면 현재 active backend는 `backend-blue`다.

## 현재 Deploy 단계 흐름

`infra/jenkins/Jenkinsfile`의 현재 배포 흐름은 아래 순서로 구현되어 있다.

1. `DEPLOY_PATH=/home/ubuntu/S14P31F204` 로 이동
2. GitLab credential로 `develop` 브랜치를 fetch
3. `git reset --hard FETCH_HEAD` 로 배포 대상 워킹트리를 최신 상태로 맞춤
4. `DOCKER_BUILDKIT=1`, `COMPOSE_DOCKER_CLI_BUILD=1` 환경에서 Docker Compose build가 BuildKit 경로를 사용하도록 설정
5. `infra/nginx/deploy.conf.d/active-backend.inc` 에서 현재 active backend를 읽음
6. 현재 active가 `backend-blue`면 target은 `backend-green`, 반대도 동일하게 계산
7. `docker compose -f docker-compose.deploy.yml up -d --build frontend ai ai-worker ocr-consumer "${INACTIVE_BACKEND}"` 실행
8. target backend에 대해 `http://<inactive>:8080/actuator/health` 헬스체크 수행
9. 헬스체크가 성공하면 `active-backend.inc`를 target backend 기준으로 갱신
10. `docker exec nginx nginx -t` 로 설정 검증
11. `docker exec nginx nginx -s reload` 로 트래픽 전환
12. 검증 또는 reload 실패 시 이전 `active-backend.inc` 내용으로 복구

즉, 현재 전략의 핵심은 "현재 서비스 중인 backend를 바로 덮어쓰지 않고, 반대편 backend를 먼저 준비한 뒤 Nginx 라우팅만 전환한다"는 점이다.

## 헬스체크 엔드포인트

현재 deploy 단계의 health check는 target backend만 확인한다.

- `http://<inactive>:8080/actuator/health` 경로를 사용한다.

`ai`, `ai-worker`, `ocr-consumer`는 backend처럼 blue-green 쌍으로 운영하지 않는 singleton 서비스다. 배포 단계에서는 frontend와 함께 재배포 대상에 포함하되, 트래픽 전환 판단은 target backend health check 기준으로 유지한다.

다만 이 경로는 Spring Boot Actuator dependency를 직접 붙여서 노출한 것이 아니라, 현재 코드 기준으로는 아래 커스텀 컨트롤러가 응답한다.

- `backend/src/main/java/com/romo/common/controller/HealthController.java`

즉 현재 구현은:

- 경로는 actuator 스타일인 `/actuator/health`
- 응답은 커스텀 컨트롤러가 `200 {"status":"UP"}` 를 반환

이 문서는 실제 현재 코드 기준 동작을 설명하며, 향후 Spring Boot Actuator를 정식 도입할 경우 구현 방식은 바뀔 수 있다.

## 왜 블루그린 전략을 선택했는지

이 전략의 목적은 배포 중 서비스 중단 위험을 줄이는 것이다.

기존처럼 active backend를 직접 재시작하거나 blue/green을 동시에 다시 올리면 다음 문제가 생길 수 있다.

- 현재 서비스 중인 backend가 배포 중 잠깐 내려갈 수 있음
- 기동 실패 시 바로 장애로 이어질 수 있음
- 새 버전 검증 전에 live traffic이 유입될 수 있음

현재 blue-green 전략은 이를 피하기 위해 다음 순서를 강제한다.

1. 현재 active backend는 그대로 둔다
2. inactive backend만 새 버전으로 준비한다
3. health check로 target backend 상태를 먼저 확인한다
4. 상태가 정상일 때만 Nginx upstream을 전환한다

이 방식의 장점:

- 현재 서비스 중인 backend를 바로 건드리지 않는다
- 전환 전에 새 backend 상태를 확인할 수 있다
- Nginx 설정 검증(`nginx -t`) 후에만 실제 reload를 수행한다
- 전환 실패 시 이전 upstream 설정으로 복구할 수 있다

즉 지금 구현은 "단순 재배포"보다 운영 리스크를 낮추기 위한 안전장치다.

## 왜 이전 active backend를 바로 중단하지 않는지

현재 `Jenkinsfile`은 전환 성공 후에도 이전 active backend를 `stop` 하지 않는다.

즉:

- 기존 active backend는 살아 있고
- 새 active backend로만 트래픽이 넘어가며
- 이전 backend는 즉시 롤백용으로 남아 있는 상태다

이렇게 둔 이유는 현재 단계에서 롤백 속도를 우선했기 때문이다.

전환 직후 문제가 발생하면:

1. `active-backend.inc` 를 이전 backend로 되돌리고
2. `nginx -s reload` 만 수행하면
3. 다시 이전 backend로 빠르게 복귀할 수 있다

만약 전환 직후 이전 active backend까지 바로 중단하면:

- 리소스는 절약되지만
- 롤백 시 backend를 다시 띄워야 하고
- 장애 복구 시간이 더 길어질 수 있다

현재 단계에서는 blue-green 전환 자체를 안정적으로 정착시키는 것이 먼저이므로, 이전 active backend는 유지하는 쪽을 선택했다.

## 추후 이전 backend 중단 전략

Nginx 전환 성공 이후 아래와 같은 정리 단계를 추가할 수 있다.

```bash
docker compose -f docker-compose.deploy.yml stop "${CURRENT_ACTIVE}"
```

또는 더 강하게 정리하려면 `rm` 또는 재배포 정책까지 묶어서 확장할 수 있다.

다만 현재 단계에서는 적용하지 않는다.

이유:

- 먼저 blue-green 전환 로직 자체를 안정화해야 한다
- 실제 운영에서 health check, nginx reload, rollback 흐름이 충분히 검증되어야 한다
- 전환 직후 문제 발생 시 빠른 복구 여지를 남겨두는 편이 안전하다

즉 "이전 backend 자동 중단"은 이후 운영 경험이 쌓인 뒤 선택적으로 도입할 수 있는 최적화 항목이지, 현재 단계의 필수 동작은 아니다.

## 운영 시 확인 포인트

배포 로그에서 아래 순서를 확인하면 현재 전략이 정상 동작하는지 판단하기 쉽다.

- `current active=..., target=...`
- `health check passed`
- `switch nginx upstream to ...`
- `validate nginx config`
- `reload nginx`
- `blue-green switch complete`

실패 시에는 아래 로그가 나오면 복구 로직이 동작한 것이다.

- `nginx config validation failed, restoring previous active backend`
- `nginx reload failed, restoring previous active backend`
