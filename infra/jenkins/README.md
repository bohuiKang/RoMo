# Jenkins 운영 문서

## 개요

이 디렉터리는 배포용 Jenkins 컨테이너 이미지와 파이프라인 스크립트를 관리한다.

- Jenkins 이미지 정의: `infra/jenkins/Dockerfile`
- 파이프라인 정의: `infra/jenkins/Jenkinsfile`
- 실패 알림 요약 스크립트: `infra/jenkins/alarm.py`
- 기본 플러그인 목록: `infra/jenkins/plugins.txt`
- 배포용 compose: `docker-compose.deploy.yml`
- blue-green 배포 설명: `infra/jenkins/BLUE_GREEN_DEPLOY.md`

현재 Jenkins는 Docker Compose로 실행되며, Jenkins 데이터는 named volume `jenkins-home`에 저장된다. 따라서 Jenkins 이미지를 재빌드해도 `down -v`만 하지 않으면 Job, Credential, 빌드 이력은 유지된다.

## 컨테이너 구성

배포 환경의 Jenkins 서비스는 `docker-compose.deploy.yml` 기준으로 실행된다.

- 서비스명: `jenkins`
- 컨테이너명: `jenkins`
- 포트:
  - `${JENKINS_HTTP_PORT}:8080`
  - `${JENKINS_AGENT_PORT}:50000`
- 볼륨:
  - `jenkins-home:/var/jenkins_home`
  - `/var/run/docker.sock:/var/run/docker.sock`
  - `/home/ubuntu/S14P31F204:/home/ubuntu/S14P31F204`

Jenkins 이미지는 `infra/jenkins/Dockerfile`에서 빌드한다.

현재 이미지에 포함된 주요 도구:

- `python3`
- `docker-ce-cli`
- `docker-buildx-plugin`
- `docker-compose-plugin`

Jenkins 컨트롤러 이미지는 최소 도구만 포함한다. 프론트엔드 빌드는 Jenkins 컨테이너 내부가 아니라, 파이프라인에서 실행하는 일회성 Node 컨테이너에서 수행한다.

## Jenkins Job 구성

현재 운영 중인 Pipeline Job은 2개다.

- `gitlab-ci`
- `gitlab-cd`

두 Job 모두 `infra/jenkins/Jenkinsfile`을 사용한다. Jenkins Job 설정은 SCM 기반 Pipeline이며, Git 저장소는 아래 URL을 사용한다.

- `https://lab.ssafy.com/s14-final/S14P31F204.git`

### gitlab-ci

역할:

- 브랜치 커밋 검증용 CI
- 백엔드 테스트, 프론트엔드 빌드, AI Docker build 검증

현재 Job 설정 기준:

- GitLab Trigger: 활성화
- `Push Events`: 비활성화
- `Opened Merge Request Events`: 활성화
- `Accepted/Closed/Approved Merge Request Events`: 비활성화
- `Build only if new commits were pushed to Merge Request`: 활성화
- Branch filter: `All`
- SCM branch spec: `**`

현재 의미:

- MR 생성 시 동작한다.
- 열려 있는 MR의 source branch에 새 커밋이 push되면 다시 동작한다.
- `dev` -> `master` MR도 source branch 기준으로 CI 검증을 수행한다.

### gitlab-cd

역할:

- `dev` 기준 배포용 CD

현재 Job 설정 기준:

- GitLab Trigger: 활성화
- `Push Events`: 활성화
- `Opened Merge Request Events`: 비활성화
- Branch filter: `All`
- SCM branch spec: `*/dev`

현재 의미:

- Job 자체는 GitLab push 이벤트 기반이다.
- 파이프라인 내부에서는 `gitlab-cd`를 `dev` 배포용으로 해석한다.
- `Prepare Metadata` 단계에서 `BUILT_BRANCH`를 강제로 `dev`로 설정한다.

## 파이프라인 동작

`infra/jenkins/Jenkinsfile`은 `JOB_NAME`에 따라 CI/CD 모드를 구분한다.

- `gitlab-ci`면 `PIPELINE_MODE=ci`
- `gitlab-cd`면 `PIPELINE_MODE=cd`

### 공통 단계

1. `Prepare Metadata`
2. `Infrastructure Check`
3. `Backend Test`
4. `Frontend Build`
5. `AI Build Check`

### CI 모드

CI 모드에서는 일반 브랜치 검증을 수행한다.

- 백엔드: `./gradlew clean test --no-daemon`
- 프론트엔드: 일회성 `node:22-bookworm` 컨테이너에서 `npm ci`, `npm run build`
- AI: `docker build -t ai-ci-check ./ai`

프론트엔드 빌드 방식:

- Jenkins 컨테이너 안에 `node`/`npm`을 설치하지 않는다.
- `docker run --rm --volumes-from jenkins ... node:22-bookworm` 형태로 임시 컨테이너를 실행한다.
- Jenkins workspace는 `--volumes-from jenkins`로 동일하게 마운트한다.
- 빌드 종료 후 임시 컨테이너는 자동 삭제된다.

예외:

- `ci`에서 `master` 브랜치인 경우 `SKIP_PIPELINE=true`
- 이 경우 `Skip Master On CI` 단계만 실행되고 나머지는 스킵된다.
- 이유: `master` 브랜치는 배포 대상 브랜치이며, MR source branch 검증과 CD job이 담당 범위를 나눈다.

### CD 모드

CD 모드에서는 `dev` 기준 검증 후 배포를 시도한다.

`Deploy` 단계 조건:

- `SKIP_PIPELINE != true`
- `PIPELINE_MODE == 'cd'`
- `BUILT_BRANCH == 'dev'`

배포 단계 주요 동작:

1. `DEPLOY_PATH=/home/ubuntu/S14P31F204` 로 이동
2. Git safe.directory 등록
3. Git credential로 원격 저장소 fetch
4. `FETCH_HEAD` 기준으로 워킹트리 갱신
5. `DOCKER_BUILDKIT=1`, `COMPOSE_DOCKER_CLI_BUILD=1` 환경에서 BuildKit 기반 Docker build 수행
6. blue-green 방식으로 inactive backend를 배포하고 Nginx upstream을 전환

주의:

- 현재 Jenkinsfile의 배포 스크립트는 `git fetch ... develop`를 사용한다.
- Job 메타데이터와 배포 조건은 `dev` 기준으로 동작한다.
- 브랜치명 정책을 변경할 경우 이 부분도 함께 점검해야 한다.
- blue-green 배포의 상세 동작과 설계 의도는 `infra/jenkins/BLUE_GREEN_DEPLOY.md` 문서에 정리되어 있다.

## Credential 설정

Jenkins에서 현재 사용 중인 주요 Credential은 아래 2개다.

- `mattermost-webhook-url`
  - 타입: Secret text 또는 equivalent
  - 용도: Mattermost 실패 알림 전송

- `gitlab-http-creds`
  - 타입: Username with password
  - 용도: 배포 시 GitLab 저장소 fetch 인증

Jenkinsfile에서의 사용 위치:

- `MM_WEBHOOK = credentials('mattermost-webhook-url')`
- `GIT_CREDENTIALS_ID = 'gitlab-http-creds'`

## Mattermost 알림

현재 정책:

- 성공 알림: 비활성화
- 실패 알림: 활성화

성공 시에는 `post { success { ... } }` 에서 단순 로그만 남기고 Mattermost로 전송하지 않는다.

실패 시에는 `post { failure { ... } }` 에서 아래 순서로 처리한다.

1. Jenkins 콘솔 로그 최근 300줄 추출
2. `infra/jenkins/alarm.py` 실행
3. 알림 payload 생성 성공 시 Mattermost 전송
4. `alarm.py` 실패 시 fallback 실패 메시지 전송

### alarm.py 역할

`alarm.py`는 실패 로그를 읽고 다음을 수행한다.

- 관련 팀 분류
  - `INFRA`
  - `AI`
  - `BACKEND`
  - `FRONTEND`
  - 매칭 실패 시 `COMMON_OPS`

- 에러 요약 추출
  - `Module not found`
  - `Can't resolve`
  - `What went wrong`
  - `Execution failed for task`
  - `There were failing tests`
  - `InvalidUseOfMatchersException`
  - 그 외 `error`, `exception`, `failed`, `failure`

- Jenkins ANSI/콘솔 노이즈 제거

최근 수정 사항:

- 예전에는 마지막 15줄만 보내서 `Deploy skipped due to earlier failure(s)` 같은 후행 로그가 요약되는 문제가 있었다.
- 현재는 최근 300줄 안에서 실제 실패 패턴을 우선 탐지하도록 개선했다.

## GitLab 웹훅 설정

Jenkins Job 설정 화면의 GitLab 트리거에서 각 Job별 Webhook URL을 확인할 수 있다.

예시:

- CI: `http://43.201.100.75:8081/project/gitlab-ci`
- CD: `http://43.201.100.75:8081/project/gitlab-cd`

GitLab 프로젝트 Webhook 설정 시 확인해야 할 것:

1. URL이 해당 Job의 webhook endpoint와 일치하는지
2. Secret token이 Jenkins Job 설정의 token과 일치하는지
3. 어떤 이벤트를 트리거할지 정책이 Job 의도와 맞는지

현재 운영 의도:

- `gitlab-ci`: MR 생성/업데이트 기반 CI
- `gitlab-cd`: `dev` 배포용 CD

만약 `gitlab-ci`를 MR 생성/업데이트 기준으로 바꾸고 싶다면 Jenkins Job 설정에서 아래처럼 조정한다.

- `Push Events`: 해제
- `Opened Merge Request Events`: 활성화
- `Build only if new commits were pushed to Merge Request`: 활성화

## Jenkins 재빌드 및 재기동

배포용 Jenkins 이미지를 다시 빌드하고 올릴 때:

```bash
docker compose -f docker-compose.deploy.yml build jenkins
docker compose -f docker-compose.deploy.yml up -d jenkins
```

주의:

- `down -v`를 사용하면 `jenkins-home` 볼륨까지 삭제되어 Jenkins 설정이 초기화될 수 있다.
- 일반적인 이미지 재빌드/재기동만으로는 Jenkins 설정이 유지된다.

## 운영 점검 포인트

### Jenkins 컨테이너 상태 확인

```bash
docker compose -f docker-compose.deploy.yml ps jenkins
docker logs --tail 100 jenkins
```

### Jenkins 컨테이너 내부 도구 확인

```bash
docker exec jenkins sh -lc 'python3 --version && docker --version'
```

### 최근 Job 로그 확인

```bash
docker exec jenkins sh -lc 'tail -n 200 /var/jenkins_home/jobs/gitlab-ci/builds/<BUILD_NUMBER>/log'
docker exec jenkins sh -lc 'tail -n 200 /var/jenkins_home/jobs/gitlab-cd/builds/<BUILD_NUMBER>/log'
```

## 파일별 역할 요약

- `Dockerfile`
  - Jenkins 런타임 이미지
  - Python, Docker CLI, Compose, Node/npm 설치

- `Jenkinsfile`
  - CI/CD 공통 파이프라인 정의
  - `JOB_NAME`으로 CI/CD 모드 분기
  - 실패 시 Mattermost 알림 전송

- `alarm.py`
  - 실패 로그 요약 및 관련 팀 분류
  - Mattermost payload 생성

- `plugins.txt`
  - Jenkins 초기 플러그인 설치 목록
