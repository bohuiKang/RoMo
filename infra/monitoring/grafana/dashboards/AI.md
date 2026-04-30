<!-- infra/monitoring/grafana/dashboards/AI.md -->
<!-- Grafana 대시보드 AI JSON 파일을 설명하는 파일입니다. -->

## AI Overview

```text
infra/monitoring/grafana/dashboards/ai-overview.json
```

AI OCR 서비스의 API, Redis queue, worker, consumer, webhook 상태를 확인하는 대시보드입니다.

현재 AI 서비스는 `ai`, `ai-worker`, `ocr-consumer` 세 컨테이너로 구성됩니다.

```text
ai
  -> FastAPI API 서버
  -> /metrics 노출

ai-worker
  -> ARQ worker
  -> 9101/metrics 노출

ocr-consumer
  -> Redis ocr:request:queue consumer
  -> 9102/metrics 노출
```

### 표시 지표

| 패널 | PromQL 기준 지표 | 설명 |
| --- | --- | --- |
| AI API UP | `up{job="ai"}` | Prometheus가 AI API `/metrics`를 정상 수집하는지 표시합니다. |
| Redis UP | `ai_redis_up{job="ai"}` | AI API 컨테이너에서 Redis 연결이 가능한지 표시합니다. |
| OCR Queue Length | `ai_arq_queue_length + ai_ocr_request_queue_length` | OCR 처리 대기 job 수를 표시합니다. |
| OCR Success Rate | `rate(ai_ocr_jobs_processed_total{status="success"}[5m])` | 최근 5분 기준 OCR 성공 처리 속도를 표시합니다. |
| OCR Failure Rate | `rate(ai_ocr_jobs_processed_total{status="failure"}[5m])` | 최근 5분 기준 OCR 실패 처리 속도를 표시합니다. |
| Webhook Failure Rate | `rate(ai_webhook_requests_total{status="failure"}[5m])` | 최근 5분 기준 Spring webhook 실패 속도를 표시합니다. |
| AI API Request Rate | `rate(ai_http_requests_total[5m])` | AI API endpoint별 요청량을 표시합니다. |
| AI API Average Latency | `ai_http_request_duration_seconds_sum / count` | AI API endpoint별 평균 응답 시간을 표시합니다. |
| Queue Length | `ai_arq_queue_length`, `ai_ocr_request_queue_length` | ARQ queue와 OCR request queue 대기 수를 구분해서 표시합니다. |
| OCR Jobs Processed | `ai_ocr_jobs_processed_total` | source와 status별 OCR 처리 결과를 표시합니다. |
| OCR Processing Duration | `ai_ocr_job_duration_seconds` | OCR 실제 처리 시간의 p95와 평균을 표시합니다. |
| Queue Wait Duration | `ai_ocr_queue_wait_seconds` | job이 queue에 들어간 뒤 처리 시작까지 걸린 시간의 p95와 평균을 표시합니다. |
| Webhook Requests | `ai_webhook_requests_total` | Spring webhook 성공, 실패, 스킵 발생 속도를 표시합니다. |
| Worker Targets UP | `up{job=~"ai-worker|ocr-consumer"}` | worker/consumer metrics target 상태를 표시합니다. |

### 지표 의미

1. AI API UP

   - 의미: Prometheus가 AI API 컨테이너의 `/metrics`를 정상적으로 수집할 수 있는지 나타냅니다.
   - 값: `1`은 `UP`, `0`은 `DOWN`을 의미합니다.
   - 이상 징후: `DOWN`이면 AI API 컨테이너 종료, 네트워크 문제, `/metrics` endpoint 오류를 의심할 수 있습니다.

2. Redis UP

   - 의미: AI API 컨테이너 기준 Redis 연결 가능 여부를 나타냅니다.
   - 값: `1`은 연결 가능, `0`은 연결 불가를 의미합니다.
   - 이상 징후: `DOWN`이면 OCR 접수, job 상태 저장, queue 길이 확인이 실패할 수 있습니다.

3. OCR Queue Length

   - 의미: OCR 처리 대기 중인 job 수를 나타냅니다.
   - 구성: `ai_arq_queue_length`는 ARQ worker queue, `ai_ocr_request_queue_length`는 ocr-consumer queue입니다.
   - 이상 징후: queue 길이가 계속 증가하면 worker 처리량 부족, OCR 엔진 지연, 외부 API 지연을 의심할 수 있습니다.

4. OCR Success Rate

   - 의미: worker/consumer가 OCR job을 성공 처리하는 속도를 나타냅니다.
   - 확인 포인트: OCR 요청량과 성공 처리량이 비슷하게 움직이는지 확인합니다.
   - 이상 징후: 요청은 들어오는데 성공 처리량이 낮으면 worker/consumer, OCR 엔진, Redis queue 상태를 확인해야 합니다.

5. OCR Failure Rate

   - 의미: OCR job 처리 중 실패가 발생하는 속도를 나타냅니다.
   - 이상 징후: 값이 증가하면 이미지 처리 오류, S3 다운로드 실패, Gemini API 실패, payload 문제를 의심할 수 있습니다.

6. Webhook Failure Rate

   - 의미: OCR 처리 결과를 Spring backend로 전달하는 webhook 실패 속도를 나타냅니다.
   - 이상 징후: OCR 성공 수는 정상인데 webhook 실패가 증가하면 backend endpoint, 네트워크, payload 계약 문제를 확인해야 합니다.

7. AI API Request Rate

   - 의미: AI API endpoint별 HTTP 요청량을 나타냅니다.
   - 확인 포인트: `/ocr/receipt`, `/ocr/status/{job_id}`, `/ocr/health` 요청량 변화를 확인합니다.
   - 참고: `/metrics` 요청은 Prometheus scrape 요청이므로 대시보드 쿼리에서 제외합니다.

8. AI API Average Latency

   - 의미: AI API endpoint별 평균 응답 시간을 나타냅니다.
   - 참고: `/ocr/receipt` 응답 시간은 OCR 실제 처리 시간이 아니라 job 접수와 queue 등록까지의 HTTP 응답 시간입니다.

9. Queue Length

   - 의미: ARQ queue와 OCR request queue를 분리해 대기 job 수를 나타냅니다.
   - 이상 징후: 특정 queue만 증가하면 해당 처리 경로의 worker 또는 consumer를 우선 확인합니다.

10. OCR Jobs Processed

   - 의미: `arq_worker`, `ocr_consumer` source별 OCR 처리 성공/실패 속도를 나타냅니다.
   - 확인 포인트: 어떤 처리 경로에서 실패가 발생하는지 구분합니다.

11. OCR Processing Duration

   - 의미: worker/consumer가 OCR job 처리를 시작한 뒤 OCR 처리와 결과 저장, webhook 호출까지 완료하는 데 걸린 시간을 나타냅니다.
   - 이상 징후: 시간이 증가하면 OCR 엔진 지연, S3 다운로드 지연, webhook 지연을 의심할 수 있습니다.

12. Queue Wait Duration

   - 의미: job이 queue에 들어간 뒤 worker/consumer가 처리하기 시작하기까지의 대기 시간을 나타냅니다.
   - 이상 징후: 대기 시간이 증가하면 처리량 부족, worker 정지, 외부 OCR 처리 병목을 의심할 수 있습니다.
   - 참고: `ocr_consumer`는 Redis 메시지에 `enqueuedAt` 또는 `enqueued_at`이 있을 때만 정확한 대기 시간이 측정됩니다.

13. Webhook Requests

   - 의미: Spring webhook 호출 결과를 success, failure, skipped로 나누어 표시합니다.
   - `skipped`: webhook URL이 설정되지 않아 호출하지 않은 경우입니다.
   - 이상 징후: failure가 증가하면 backend endpoint와 네트워크, 요청 payload를 확인합니다.

14. Worker Targets UP

   - 의미: Prometheus가 `ai-worker:9101`, `ocr-consumer:9102` metrics endpoint를 정상 수집하는지 나타냅니다.
   - 이상 징후: target이 `DOWN`이면 해당 컨테이너 종료, metrics server 시작 실패, Docker 네트워크 문제를 확인합니다.

### 참고

`ai_http_request_duration_seconds`는 HTTP API 응답 시간이고, `ai_ocr_job_duration_seconds`는 OCR job 실제 처리 시간입니다.

비동기 구조에서는 `/ocr/receipt`가 빠르게 응답해도 OCR 실제 처리는 worker/consumer에서 나중에 수행될 수 있습니다. 따라서 사용자 체감 지연을 보려면 queue 대기 시간과 OCR 처리 시간을 함께 확인해야 합니다.

현재 대시보드는 S3 다운로드 시간, Gemini API 호출 시간, OCR confidence 분포는 별도 지표로 분리하지 않습니다. 병목 분석이 더 필요하면 해당 계층별 지표를 추가해야 합니다.
