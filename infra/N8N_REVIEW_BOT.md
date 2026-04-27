# n8n MR 리뷰봇 구축 문서

## 1. 개요

이 문서는 GitLab Merge Request 리뷰봇을 n8n으로 구축한 방법을 정리한다.

리뷰봇은 GitLab MR Webhook 이벤트를 받아 MR diff를 조회하고, AI 리뷰 결과를 GitLab MR 코멘트로 남긴다.

전체 흐름은 다음과 같다.

```text
GitLab MR Webhook
 -> n8n Webhook
 -> Secret Token 검증
 -> MR 생성 이벤트 여부 확인
 -> MR diff 조회
 -> AI 리뷰 생성
 -> GitLab MR 코멘트 작성
```

현재 구현은 라인별 코멘트가 아니라 MR 전체에 하나의 일반 코멘트를 작성하는 방식이다.

## 2. n8n 구축

### 2.1 Workflow 구성

n8n workflow는 아래 노드 흐름으로 구성했다.
![alt text](n8n.png)

```text
Webhook
 -> IF Secret Token
    -> true
        -> IF MR Created
            -> true
                -> Get MR Diffs
                -> Build Review Prompt
                -> Generate AI Review
                -> Post GitLab Comment
                -> Respond OK
            -> false
                -> Respond Skip
    -> false
        -> Reject Invalid Token
```

각 노드의 역할은 다음과 같다.

- `Webhook`: GitLab MR Webhook 이벤트 수신
- `IF Secret Token`: GitLab Webhook Secret Token 검증
- `IF MR Created`: MR 생성 이벤트인지 확인
- `Get MR Diffs`: GitLab API로 MR diff 조회
- `Build Review Prompt`: 파일별 diff를 AI 리뷰 입력 형태로 정리
- `Generate AI Review`: GMS OpenAI 호환 API로 리뷰 생성
- `Post GitLab Comment`: GitLab MR에 리뷰 코멘트 작성
- `Respond OK`: 정상 처리 응답 반환
- `Respond Skip`: 리뷰 대상이 아닌 이벤트에 대한 정상 skip 응답 반환
- `Reject Invalid Token`: 잘못된 Secret Token 요청 거절

### 2.2 Webhook 설정

n8n Webhook Trigger는 GitLab에서 보내는 MR 이벤트를 받는 진입점이다.

설정:

- HTTP Method: `POST`
- Path: `gitlab/mr-review`
- Response 방식: `Respond to Webhook` 노드에서 처리

운영 URL:

```text
https://n8n.zeromemo.site/webhook/gitlab/mr-review
```

GitLab Webhook에는 테스트 URL이 아니라 운영 URL을 등록한다.

### 2.3 Secret Token 검증

GitLab Webhook 설정에 Secret Token을 등록하고, n8n의 IF 노드에서 요청 헤더를 검증한다.

검증 대상 헤더:

```text
x-gitlab-token
```

동작:

- 토큰이 일치하면 리뷰 workflow를 계속 진행한다.
- 토큰이 일치하지 않으면 `401` 응답을 반환한다.

이 검증은 외부에서 임의로 n8n Webhook을 호출하는 것을 막기 위한 최소 보안 장치다.

### 2.4 MR 생성 이벤트 필터링

GitLab은 MR 설명 수정, 제목 수정, 새 커밋 push 같은 변경도 `Merge Request Hook`으로 보낼 수 있다.

현재 리뷰봇은 MR 생성 시점에만 리뷰 코멘트를 남기도록 설정한다.

검증 대상 값:

```text
body.object_attributes.action
```

통과 조건:

```text
open
```

동작:

- `open`: MR 생성 이벤트로 보고 리뷰 workflow를 계속 진행한다.
- 그 외 값: 리뷰를 생성하지 않고 skip 응답을 반환한다.

이 설정으로 MR 설명 업데이트만 했을 때 리뷰 코멘트가 중복 생성되는 것을 방지한다.

### 2.5 GitLab MR diff 조회

Secret Token 검증이 통과하면 GitLab API로 MR diff를 조회한다.

사용 API:

```text
GET /api/v4/projects/:project_id/merge_requests/:merge_request_iid/diffs
```

필요한 값:

- `project_id`: GitLab Webhook payload의 프로젝트 ID
- `merge_request_iid`: GitLab Webhook payload의 MR IID
- `PRIVATE-TOKEN`: GitLab API 호출용 Personal Access Token

Webhook Secret Token과 GitLab PAT는 서로 다른 값이다. GitLab PAT는 MR diff 조회와 MR 코멘트 작성을 위해 사용한다.

### 2.6 리뷰 입력 생성

GitLab API에서 받은 파일별 diff 목록을 AI가 읽을 수 있는 하나의 입력으로 정리한다.

이 단계에서 처리하는 내용:

- 파일별 diff 병합
- lockfile 등 리뷰 가치가 낮은 파일 제외
- MR 제목, source branch, target branch 등 메타데이터 정리

현재는 n8n Code 노드를 사용한다.

### 2.7 AI 리뷰 생성

AI 리뷰 생성은 GMS의 OpenAI 호환 Chat Completions API를 HTTP Request 노드로 호출한다.

사용 엔드포인트:

```text
POST https://gms.ssafy.io/gmsapi/api.openai.com/v1/chat/completions
```

사용 모델:

```text
gpt-5-mini
```

리뷰 프롬프트 방향:

- 한국어로 작성
- 사람이 MR에 남기는 자연스러운 리뷰 코멘트 형태
- 버그, 보안, 회귀, 엣지 케이스, 테스트 누락 중심
- 스타일 지적은 correctness에 영향을 줄 때만 작성
- 파일명, 함수명, 엔드포인트는 백틱으로 감싸서 표기
- 작성자 이름 직접 언급 금지
- 개인적인 후속 지원 문구 금지
- AI 리뷰는 참고용이며 직접 검증이 필요하다는 안내 포함

### 2.8 GitLab MR 코멘트 작성

AI 응답이 생성되면 GitLab API로 MR에 코멘트를 작성한다.

사용 API:

```text
POST /api/v4/projects/:project_id/merge_requests/:merge_request_iid/notes
```

요청 구성:

- Header: `PRIVATE-TOKEN`
- Body Content Type: `Form Urlencoded`
- Body parameter: `body`

GitLab note 작성 시 JSON body에서 `406` 오류가 발생할 수 있어 `Form Urlencoded` 방식으로 구성했다.

### 2.9 GitLab Webhook 설정

GitLab 프로젝트 Webhook에는 n8n Production URL을 등록한다.

URL:

```text
https://n8n.zeromemo.site/webhook/gitlab/mr-review
```

Trigger:

```text
Merge request events
```

Secret Token:

- 랜덤 문자열을 생성해 GitLab Webhook에 등록한다.
- 같은 값을 n8n의 `IF Secret Token` 노드에도 등록한다.

현재 MVP에서는 댓글 이벤트를 사용하지 않는다. 댓글 명령 기반 기능이 필요하면 `Comments` 이벤트를 추가하고 `Note Hook` 분기를 별도로 구성한다.

## 3. 환경 구축

### 3.1 Docker Compose

n8n은 배포용 Compose 파일인 `docker-compose.deploy.yml`에 서비스로 추가했다.

구성 요약:

- 서비스명: `n8n`
- 컨테이너명: `n8n`
- 이미지: `n8nio/n8n:latest`
- 내부 포트: `5678`
- 데이터 볼륨: `n8n-data:/home/node/.n8n`
- 외부 포트 직접 공개 없음
- Nginx reverse proxy를 통해 접근

실행:
```bash
docker compose -f docker-compose.deploy.yml up -d n8n
```

확인:

```bash
docker compose -f docker-compose.deploy.yml ps n8n
docker logs --tail 100 n8n
```

### 3.2 Nginx

n8n은 `n8n.zeromemo.site` 서브도메인으로 노출한다.

Nginx 설정 파일:

```text
infra/nginx/deploy.conf.d/app.conf
```

라우팅 구성:

- `http://n8n.zeromemo.site` 요청은 HTTPS로 리다이렉트
- `https://n8n.zeromemo.site` 요청은 Docker 네트워크 내부의 `n8n:5678`로 프록시
- WebSocket/upgrade 헤더 전달
- 긴 요청 처리를 위해 `proxy_read_timeout` 설정

Nginx 설정 검증:

```bash
docker exec nginx nginx -t
```

Nginx reload:

```bash
docker exec nginx nginx -s reload
```

접속 확인:

```bash
curl -I https://n8n.zeromemo.site
```

정상이라면 `HTTP/2 200` 응답이 온다.

### 3.3 DNS

`n8n.zeromemo.site`가 EC2 public IP를 바라보도록 A 레코드를 추가했다.

예:

```text
Type: A
Name: n8n
Value: 43.201.100.75
```

확인:

```bash
dig +short n8n.zeromemo.site A
```

### 3.4 HTTPS 인증서

`zeromemo.site` 인증서에 `n8n.zeromemo.site`를 SAN으로 포함해 사용한다.

확인:

```bash
openssl x509 -in infra/nginx/certs/zeromemo.site/fullchain.pem \
  -noout -ext subjectAltName
```

정상 예:

```text
DNS:n8n.zeromemo.site, DNS:zeromemo.site
```

## 4. 운영 주의사항

### 4.1 토큰 관리

다음 값은 외부에 노출되면 즉시 폐기하고 재발급한다.

- GitLab Webhook Secret Token
- GitLab Personal Access Token
- GMS API Key

권장 사항:

- GitLab PAT는 리뷰봇 전용 계정으로 발급한다.
- n8n Credential 기능을 사용해 토큰을 직접 노드에 노출하지 않도록 개선한다.
- 스크린샷, 문서, MR 설명에 토큰 값을 포함하지 않는다.

### 4.2 중복 리뷰

현재 MVP는 MR 이벤트가 발생할 때마다 코멘트를 새로 작성할 수 있다.

향후 개선 방향:

- MR notes 조회
- 이전 리뷰봇 코멘트 존재 여부 확인
- commit SHA 기준 중복 리뷰 방지
- 기존 코멘트 수정 또는 신규 코멘트 작성 정책 결정

### 4.3 대형 MR 처리

대형 MR은 AI 요청 비용과 응답 품질 문제가 생길 수 있다.

향후 개선 방향:

- lockfile 제외
- generated file 제외
- binary file 제외
- diff 길이 제한
- 너무 큰 MR은 자동 리뷰 대신 안내 코멘트 작성

## 5. 향후 개선 TODO

- [ ] n8n Credential로 GitLab PAT와 GMS Key 분리 관리
- [ ] MR commit SHA 기준 중복 리뷰 방지
- [ ] `revbot help` 댓글 명령 처리
- [ ] `/review` 댓글 명령 기반 수동 재리뷰
- [ ] 라인별 GitLab discussion 코멘트 지원
- [ ] diff 크기 제한 및 대형 MR 스킵 정책 추가
- [ ] workflow export JSON을 저장소에 백업할지 검토
- [ ] n8n 접근 IP 제한 또는 Basic Auth 추가 검토
