# Frontend Docker 설정 가이드

## 개요

이 프론트엔드는 Next.js 애플리케이션입니다.

일반 React/Vite 프로젝트처럼 정적 파일만 빌드해서 Nginx가 직접 서빙하는 방식이 아니라, 현재 설정에서는 Next.js standalone 서버를 Docker 컨테이너 안에서 실행합니다.

컨테이너 내부에서 Next.js 서버는 `3000`번 포트로 실행됩니다.

## 관련 파일

- `frontend/Dockerfile`: Next.js 프론트엔드 운영용 Docker 이미지 설정
- `frontend/.dockerignore`: Docker build context에서 제외할 파일 설정
- `frontend/next.config.ts`: `output: "standalone"` 설정

`output: "standalone"`을 사용하면 Next.js가 운영 실행에 필요한 파일만 `.next/standalone`에 모읍니다. Docker runtime 이미지에서는 이 결과물만 복사해서 더 가볍게 실행할 수 있습니다.

## 이미지 빌드

레포지토리 루트에서 실행합니다.

```bash
docker build -t romo-frontend:local ./frontend
```

빌드가 성공하면 `romo-frontend:local` 이미지가 생성됩니다.

## 컨테이너 실행

```bash
docker run --rm --name romo-frontend -p 3000:3000 romo-frontend:local
```

정상 실행되면 다음과 비슷한 로그가 출력됩니다.

```text
▲ Next.js 16.2.4
- Local:   http://localhost:3000
- Network: http://0.0.0.0:3000
✓ Ready
```

브라우저에서 아래 주소로 접속합니다.

```text
http://localhost:3000
```

또는 Git Bash에서 다음 명령으로 확인할 수 있습니다.

```bash
curl http://localhost:3000
```

HTML이 출력되면 프론트엔드 컨테이너가 정상적으로 실행된 것입니다.

## Docker Compose 실행

루트 `docker-compose.yml`에 `frontend` 서비스가 추가되어 있습니다.

`.env` 파일에는 다음 값이 필요합니다.

```env
FRONTEND_PORT=3000
FRONTEND_URL=http://localhost:3000
```

프론트엔드 서비스만 빌드하고 실행하려면 레포지토리 루트에서 다음 명령을 사용합니다.

```bash
docker compose up -d --build frontend
```

로그 확인:

```bash
docker compose logs -f frontend
```

healthcheck 상태 확인:

```bash
docker compose ps frontend
```

`healthy`로 표시되면 Next.js 서버가 컨테이너 내부에서 HTTP 응답을 정상적으로 반환하는 상태입니다.

중지:

```bash
docker compose stop frontend
```

전체 서비스를 함께 실행하는 경우에는 기존 compose 실행 방식에 따라 실행하면 됩니다.

## 백그라운드 실행

터미널을 점유하지 않고 실행하려면 `-d` 옵션을 사용합니다.

```bash
docker run -d --name romo-frontend -p 3000:3000 romo-frontend:local
```

로그 확인:

```bash
docker logs -f romo-frontend
```

컨테이너 중지:

```bash
docker stop romo-frontend
```

동일한 이름의 컨테이너가 이미 있어서 재실행이 안 될 경우:

```bash
docker rm -f romo-frontend
docker run -d --name romo-frontend -p 3000:3000 romo-frontend:local
```

## API 호출 방식

API 호출 경로는 백엔드 API 명세와 Nginx 프록시 설정에 맞춰 연동합니다.

예를 들어 Nginx가 같은 도메인에서 API 요청을 백엔드로 프록시하는 구조라면, 프론트엔드에서는 상대 경로를 사용할 수 있습니다.

```text
사용자 브라우저
→ Nginx
   → 프론트엔드 요청 : frontend:3000
   → API 요청       : backend
```

이 경우 프론트엔드에서는 서버 내부 주소를 직접 사용하지 않습니다.

사용하지 않는 방식:

```ts
fetch("http://backend:8080/api/plans");
fetch("http://localhost:8080/api/plans");
```

상대 경로 예시:

```ts
fetch("/api/plans");
```

단, 실제 API prefix와 endpoint는 백엔드 API 명세 및 infra의 Nginx 설정에 맞춰 결정합니다.

## 환경 변수

현재 Docker 실행 자체에는 별도의 프론트엔드 환경 변수가 필수는 아닙니다.

다만 나중에 API base URL을 환경 변수로 관리해야 한다면 다음 build arg를 사용할 수 있도록 Dockerfile에 준비되어 있습니다.

```bash
docker build \
  --build-arg BACKEND_INTERNAL_URL=http://backend:8080 \
  -t romo-frontend:local \
  ./frontend
```

Nginx에서 같은 도메인으로 API 요청을 프록시하는 구조라면, 프론트엔드는 별도 API 도메인을 몰라도 됩니다.

## Infra 전달 내용

infra 담당자에게 전달할 핵심 내용은 다음과 같습니다.

```text
프론트엔드는 Next.js standalone Docker 이미지로 실행됩니다.
Docker build context는 ./frontend 입니다.
Dockerfile 위치는 ./frontend/Dockerfile 입니다.
컨테이너 내부 포트는 3000입니다.
루트 docker-compose.yml에 frontend 서비스가 추가되어 있습니다.
외부 포트는 FRONTEND_PORT 값으로 조정할 수 있습니다.
frontend 서비스에는 Next.js 서버 응답 확인용 healthcheck가 포함되어 있습니다.
외부 포트, 도메인, SSL, Nginx 라우팅은 infra 쪽 설정에 맞춰 결정하면 됩니다.
```

## 현재 확인된 내용

다음 항목을 로컬에서 확인했습니다.

- Docker 이미지 빌드 성공
- Docker 컨테이너 실행 성공
- Docker Compose frontend 서비스 인식 확인
- Next.js 서버 Ready 로그 확인
- `curl http://localhost:3000` 실행 시 HTML 출력 확인

따라서 현재 프론트엔드 Docker 설정은 서버 배포용으로 전달 가능한 상태입니다.
