<!-- infra/monitoring/grafana/dashboards/README.md -->
<!-- Grafana 대시보드 JSON 파일을 저장하는 디렉터리를 설명하는 파일입니다. -->

# Grafana Dashboards

Grafana에서 export한 dashboard JSON 파일을 이 디렉터리에 둡니다.

## Backend Overview

```text
infra/monitoring/grafana/dashboards/backend-overview.json
```

Spring Boot 백엔드의 운영 상태를 확인하는 대시보드입니다.

현재 `backend-blue`, `backend-green` 두 인스턴스를 `color` 라벨로 구분해서 표시합니다.

### 표시 지표

| 패널 | PromQL 기준 지표 | 설명 |
| --- | --- | --- |
| Backend UP | `up{job="backend"}` | Prometheus가 각 백엔드 인스턴스의 `/actuator/prometheus`를 정상 수집하는지 표시합니다. |
| Request Rate | `http_server_requests_seconds_count` | 백엔드 인스턴스별 초당 요청 수를 표시합니다. |
| 5xx Error Rate | `http_server_requests_seconds_count{status=~"5.."}` | 백엔드 인스턴스별 5xx 서버 에러 발생률을 표시합니다. |
| Average Latency | `http_server_requests_seconds_sum / http_server_requests_seconds_count` | 백엔드 인스턴스별 평균 응답 시간을 표시합니다. |
| JVM Memory Used | `jvm_memory_used_bytes` | JVM heap, nonheap 메모리 사용량을 표시합니다. |
| JVM Live Threads | `jvm_threads_live_threads` | 현재 살아 있는 JVM 스레드 수를 표시합니다. |
| DB Connection Pool | `hikaricp_connections_active`, `hikaricp_connections_pending` | DB 커넥션 풀의 active, pending 커넥션 수를 표시합니다. |
| Endpoint Request Rate Top 10 | `http_server_requests_seconds_count` | 최근 5분 기준 요청량이 많은 엔드포인트 상위 10개를 표시합니다. |
| Endpoint 4xx Error Rate Top 10 | `http_server_requests_seconds_count{status=~"4.."}` | 최근 5분 기준 사용자 오류가 많이 발생한 엔드포인트 상위 10개를 표시합니다. |
| Endpoint 5xx Error Rate Top 10 | `http_server_requests_seconds_count{status=~"5.."}` | 최근 5분 기준 서버 오류가 많이 발생한 엔드포인트 상위 10개를 표시합니다. |
| Endpoint Average Latency Top 10 | `http_server_requests_seconds_sum / http_server_requests_seconds_count` | 최근 5분 기준 평균 응답 시간이 긴 엔드포인트 상위 10개를 표시합니다. |

### 지표 의미

1. Backend UP

   - 의미: 백엔드 인스턴스가 Prometheus 기준으로 수집 가능한 상태인지 나타냅니다.
   - 값: `1`은 `UP`, `0`은 `DOWN`을 의미합니다.
   - 확인 포인트: `backend-blue`, `backend-green`이 모두 `UP`인지 확인합니다.
   - 이상 징후: 하나라도 `DOWN`이면 컨테이너 종료, 네트워크 문제, `/actuator/prometheus` 응답 실패를 의심할 수 있습니다.

2. Request Rate

   - 의미: 백엔드가 초당 처리하는 HTTP 요청 수를 나타냅니다.
   - 확인 포인트: 트래픽 증가, 요청 감소, 특정 인스턴스 쏠림을 확인합니다.
   - blue/green 관점: 현재 트래픽을 받는 인스턴스와 대기 인스턴스의 요청량 차이를 확인할 수 있습니다.
   - 이상 징후: 요청량이 갑자기 0에 가까워지면 라우팅 문제나 서비스 접근 문제를 의심할 수 있습니다.

3. 5xx Error Rate

   - 의미: 백엔드에서 발생하는 5xx 서버 에러 비율을 나타냅니다.
   - 확인 포인트: 배포 이후 5xx가 증가하는지 확인합니다.
   - 이상 징후: 값이 증가하면 애플리케이션 예외, DB 연결 문제, 외부 API 실패, 배포 후 회귀 문제를 의심할 수 있습니다.
   - 참고: 데이터가 없거나 0이면 해당 시간 구간에 5xx 응답이 없었다는 의미일 수 있습니다.

4. Average Latency

   - 의미: 백엔드 HTTP 요청의 평균 응답 시간을 나타냅니다.
   - 확인 포인트: 평소보다 응답 시간이 증가하는지 확인합니다.
   - 이상 징후: 값이 상승하면 API 처리 지연, DB 쿼리 지연, 외부 API 지연, JVM 리소스 부족을 의심할 수 있습니다.
   - 한계: 평균값은 일부 느린 요청을 놓칠 수 있으므로 추후 p95, p99 응답 시간을 추가하는 것이 좋습니다.

5. JVM Memory Used

   - 의미: JVM이 사용 중인 메모리 양을 나타냅니다.
   - 구분: `heap`은 객체가 생성되고 GC 대상이 되는 주요 메모리 영역입니다.
   - 구분: `nonheap`은 클래스 메타데이터, JIT 컴파일 정보 등 JVM 내부 영역입니다.
   - 이상 징후: heap 사용량이 계속 증가하고 GC 이후에도 내려가지 않으면 메모리 누수 가능성을 의심할 수 있습니다.

6. JVM Live Threads

   - 의미: 현재 JVM에서 살아 있는 스레드 수를 나타냅니다.
   - 확인 포인트: 평소보다 스레드 수가 계속 증가하는지 확인합니다.
   - 이상 징후: 증가한 뒤 내려오지 않으면 요청 처리 지연, 비동기 작업 누적, 스레드 누수 가능성을 확인해야 합니다.
   - 참고: 순간적인 증가는 정상일 수 있습니다.

7. DB Connection Pool

   - 의미: HikariCP DB 커넥션 풀 상태를 나타냅니다.
   - `active`: 현재 사용 중인 DB 커넥션 수입니다.
   - `pending`: DB 커넥션을 기다리는 요청 수입니다.
   - 이상 징후: `active`가 높게 유지되면 DB 사용량이 많은 상태입니다.
   - 이상 징후: `pending`이 0보다 커지면 DB 지연, 커넥션 풀 부족, 트랜잭션 미반납 문제를 의심할 수 있습니다.

8. Endpoint Request Rate Top 10

   - 의미: 최근 5분 기준 요청량이 많은 엔드포인트 상위 10개를 나타냅니다.
   - 확인 포인트: 실제로 많이 사용되는 API와 트래픽 집중 지점을 확인합니다.
   - 이상 징후: 특정 엔드포인트 요청량이 갑자기 증가하면 반복 호출, 프론트엔드 요청 루프, 비정상 트래픽을 의심할 수 있습니다.
   - 참고: `/actuator.*` 경로는 제외합니다.

9. Endpoint 4xx Error Rate Top 10

   - 의미: 최근 5분 기준 4xx 사용자 오류가 많이 발생한 엔드포인트 상위 10개를 나타냅니다.
   - 확인 포인트: 잘못된 요청, 인증 실패, 권한 실패, validation 실패가 어느 API에서 많이 발생하는지 확인합니다.
   - 이상 징후: 특정 엔드포인트의 4xx가 급증하면 프론트엔드 요청 형식 변경, 인증 만료 처리 문제, API 계약 불일치를 의심할 수 있습니다.
   - 참고: 4xx는 대부분 서버 장애라기보다 사용자 요청 또는 클라이언트 연동 문제에 가깝습니다.

10. Endpoint 5xx Error Rate Top 10

   - 의미: 최근 5분 기준 5xx 서버 오류가 많이 발생한 엔드포인트 상위 10개를 나타냅니다.
   - 확인 포인트: 어떤 API에서 서버 내부 오류가 발생하는지 확인합니다.
   - 이상 징후: 특정 엔드포인트의 5xx가 증가하면 애플리케이션 예외, DB 문제, 외부 API 실패, 배포 후 회귀 문제를 우선 확인해야 합니다.
   - 참고: 데이터가 없으면 해당 시간 구간에 5xx 오류가 없었다는 의미일 수 있습니다.

11. Endpoint Average Latency Top 10

   - 의미: 최근 5분 기준 평균 응답 시간이 긴 엔드포인트 상위 10개를 나타냅니다.
   - 확인 포인트: 전체 평균 응답 시간에서는 보이지 않는 느린 API를 찾습니다.
   - 이상 징후: 특정 엔드포인트만 느리면 해당 API의 DB 쿼리, 외부 API 호출, 파일 처리, 비즈니스 로직 병목을 확인해야 합니다.
   - 한계: 평균값은 일부 매우 느린 요청을 놓칠 수 있으므로 추후 p95, p99 응답 시간 패널을 추가하는 것이 좋습니다.

### 참고

`Request Rate`, `5xx Error Rate`, `Average Latency`, 엔드포인트별 패널은 Spring Boot가 기록하는 HTTP 서버 요청 메트릭을 사용합니다.

사용자 API 트래픽 기준으로 보기 위해 `/actuator.*` 경로는 쿼리에서 제외합니다.
