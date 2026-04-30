<!-- infra/monitoring/grafana/dashboards/Nginx.md -->
<!-- Grafana 대시보드 Nginx JSON 파일을 설명하는 파일입니다. -->

## Nginx Overview

```text
infra/monitoring/grafana/dashboards/nginx-overview.json
```

Nginx의 운영 상태와 진입 트래픽 흐름을 확인하는 대시보드입니다.

현재 nginx는 `stub_status`를 `http://nginx:8080/nginx_status`로 노출하고, `nginx-exporter`가 이를 Prometheus 지표로 변환합니다.

이 대시보드는 nginx가 정상적으로 동작하는지, 요청량이 얼마나 들어오는지, 연결 상태가 어떻게 분포되어 있는지를 확인하는 데 사용합니다.

### 표시 지표

| 패널 | PromQL 기준 지표 | 설명 |
| --- | --- | --- |
| Nginx UP | `nginx_up{job="nginx"}` | nginx-exporter가 nginx `/nginx_status`를 정상 수집하는지 표시합니다. |
| Requests Per Second | `rate(nginx_http_requests_total{job="nginx"}[5m])` | 최근 5분 기준 nginx가 처리하는 초당 요청 수를 표시합니다. |
| Active Connections | `nginx_connections_active{job="nginx"}` | 현재 활성 클라이언트 연결 수를 표시합니다. |
| Total Requests | `nginx_http_requests_total{job="nginx"}` | nginx가 처리한 누적 HTTP 요청 수를 표시합니다. |
| Request Rate | `rate(nginx_http_requests_total{job="nginx"}[5m])` | nginx 요청량 추이를 시간대별로 표시합니다. |
| Connection States | `nginx_connections_active`, `nginx_connections_reading`, `nginx_connections_writing`, `nginx_connections_waiting` | nginx 연결 상태별 개수를 표시합니다. |
| Connection Rate | `rate(nginx_connections_accepted{job="nginx"}[5m])`, `rate(nginx_connections_handled{job="nginx"}[5m])` | 최근 5분 기준 연결 수락/처리 속도를 표시합니다. |
| Prometheus Target Errors | `count(up{job="nginx"} == 0) or vector(0)` | Prometheus 기준 nginx scrape target 장애 개수를 표시합니다. |

### 지표 의미

1. Nginx UP

   - 의미: nginx-exporter가 nginx의 `/nginx_status` endpoint를 정상적으로 읽고 있는지 나타냅니다.
   - 값: `1`은 `UP`, `0`은 `DOWN`을 의미합니다.
   - 확인 포인트: nginx 컨테이너와 nginx-exporter 컨테이너가 모두 정상 실행 중인지 확인합니다.
   - 이상 징후: `DOWN`이면 nginx 컨테이너 종료, `/nginx_status` 접근 차단, exporter scrape URI 오류, Docker 네트워크 문제를 의심할 수 있습니다.

2. Requests Per Second

   - 의미: nginx가 초당 처리하는 HTTP 요청 수를 나타냅니다.
   - 확인 포인트: 전체 서비스 진입 트래픽이 평소보다 증가하거나 감소하는지 확인합니다.
   - 이상 징후: 요청량이 갑자기 0에 가까워지면 외부 접근 문제, DNS 문제, nginx 라우팅 문제를 의심할 수 있습니다.
   - 이상 징후: 요청량이 급증하면 정상 트래픽 증가, 반복 요청, 비정상 접근을 함께 확인해야 합니다.

3. Active Connections

   - 의미: 현재 nginx에 열려 있는 전체 클라이언트 연결 수를 나타냅니다.
   - 확인 포인트: 트래픽 증가와 함께 연결 수가 증가하는지 확인합니다.
   - 이상 징후: 요청량은 낮은데 active connection이 높게 유지되면 keep-alive 연결 누적, 느린 클라이언트, upstream 응답 지연을 의심할 수 있습니다.

4. Total Requests

   - 의미: nginx가 시작된 이후 처리한 누적 HTTP 요청 수를 나타냅니다.
   - 확인 포인트: 값이 계속 증가하는지 확인해 nginx가 실제 요청을 받고 있는지 판단합니다.
   - 참고: 컨테이너가 재시작되면 exporter가 읽는 nginx 누적 카운터도 초기화될 수 있습니다.

5. Request Rate

   - 의미: 시간 흐름에 따른 nginx 요청량 변화를 나타냅니다.
   - 확인 포인트: 배포, 장애, 외부 이벤트 전후로 요청량 패턴이 어떻게 바뀌는지 확인합니다.
   - 이상 징후: 특정 시점부터 요청량이 급감하면 nginx 앞단의 네트워크, DNS, 인증서, 방화벽 문제를 우선 확인합니다.

6. Connection States

   - 의미: nginx 연결 상태를 active, reading, writing, waiting으로 나누어 나타냅니다.
   - `active`: 현재 열려 있는 전체 연결 수입니다.
   - `reading`: nginx가 클라이언트 요청 헤더를 읽고 있는 연결 수입니다.
   - `writing`: nginx가 클라이언트에게 응답을 쓰고 있는 연결 수입니다.
   - `waiting`: keep-alive 상태로 다음 요청을 기다리는 연결 수입니다.
   - 이상 징후: `writing`이 높게 유지되면 응답 전송 지연, 큰 응답, 클라이언트 네트워크 지연을 의심할 수 있습니다.
   - 이상 징후: `waiting`이 비정상적으로 높으면 keep-alive 연결이 많이 유지되는 상태입니다.

7. Connection Rate

   - 의미: nginx가 초당 수락하고 처리하는 연결 수를 나타냅니다.
   - `accepted`: nginx가 수락한 연결 수입니다.
   - `handled`: nginx가 실제 처리한 연결 수입니다.
   - 확인 포인트: `accepted`와 `handled`가 비슷하게 움직이는지 확인합니다.
   - 이상 징후: 두 값의 차이가 커지면 연결 처리 실패, worker connection 한계, 리소스 부족 가능성을 확인해야 합니다.

8. Prometheus Target Errors

   - 의미: Prometheus가 nginx job target을 정상 scrape하지 못하는 개수를 나타냅니다.
   - 값: `0`이면 정상, `1` 이상이면 nginx job target 중 장애가 있는 상태입니다.
   - 확인 포인트: Prometheus Targets 화면에서 `nginx-exporter:9113` 상태를 함께 확인합니다.
   - 이상 징후: 값이 증가하면 nginx-exporter 컨테이너 상태, Prometheus scrape 설정, Docker 네트워크를 확인해야 합니다.

### 참고

이 대시보드는 nginx `stub_status` 기반 지표만 사용합니다.

`stub_status`는 nginx의 기본 상태와 연결 수, 누적 요청 수만 제공합니다. 따라서 HTTP status code별 요청 수, URI별 요청 수, endpoint별 응답 시간, upstream 응답 시간은 이 대시보드에서 확인할 수 없습니다.

API별 `4xx`, `5xx`, 응답 시간, 클라이언트 IP별 요청량을 보려면 nginx access log를 JSON 형식으로 남기고 Loki, Promtail 같은 로그 수집 파이프라인으로 Grafana에 연결해야 합니다.

현재 구성에서 nginx-exporter가 읽는 endpoint는 외부에 공개하지 않고 Docker 내부 네트워크에서만 접근하는 것을 전제로 합니다.
