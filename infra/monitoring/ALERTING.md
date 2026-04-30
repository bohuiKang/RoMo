<!-- infra/monitoring/ALERTING.md -->

# Prometheus Alerting

Prometheus가 운영 지표를 평가하고, 장애 조건이 발생하면 Alertmanager가 n8n Webhook으로 알림을 전달한다.

## Flow

```text
Prometheus rules
-> Alertmanager
-> n8n webhook: http://n8n:5678/webhook/prometheus/alerts
-> MatterMost
```

Alertmanager는 Docker 내부 네트워크에서 n8n을 직접 호출한다. 외부 공개 URL을 사용하지 않기 때문에 nginx, DNS, TLS 상태와 무관하게 알림 전달을 시도할 수 있다.

## Files

```markdown
infra/monitoring/prometheus/prometheus.yml
infra/monitoring/prometheus/rules/service-alerts.yml
infra/monitoring/alertmanager/alertmanager.yml
docker-compose.deploy.yml
```

## Alert Rules

현재 기본 알림은 다음 상황을 감지한다.

| Alert | Severity | Condition |
| --- | --- | --- |
| `TargetDown` | warning | backend, nginx, redis를 제외한 Prometheus scrape 대상이 5분 이상 DOWN |
| `BackendInstanceDown` | critical | blue/green 백엔드 인스턴스가 1분 이상 DOWN |
| `NginxExporterDown` | critical | nginx exporter DOWN 또는 nginx_status 수집 실패 |
| `RedisDown` | critical | Redis exporter DOWN 또는 Redis 응답 실패 |
| `HostHighCpuUsage` | warning | 호스트 CPU 사용률 85% 초과 10분 지속 |
| `HostHighMemoryUsage` | warning | 호스트 메모리 사용률 85% 초과 10분 지속 |
| `HostDiskSpaceLow` | warning | 호스트 디스크 사용률 85% 초과 10분 지속 |
| `ContainerRestarting` | warning | 주요 컨테이너가 10분 안에 재시작 |
| `ContainerHighMemoryUsage` | warning | 주요 컨테이너 메모리 사용률이 호스트 기준 80% 초과 10분 지속 |

## Monitoring Layers

현재 알림은 모니터링 3계층 중 1계층과 2계층을 중심으로 구성되어 있다.

| Layer | Scope | Current Alerts |
| --- | --- | --- |
| 1계층: 인프라 | 서버, 컨테이너, nginx, Redis, Prometheus, Alertmanager, exporter, CPU, 메모리, 디스크 | `NginxExporterDown`, `RedisDown`, `HostHighCpuUsage`, `HostHighMemoryUsage`, `HostDiskSpaceLow`, `ContainerRestarting`, `ContainerHighMemoryUsage`, 일부 `TargetDown` |
| 2계층: 애플리케이션 | backend, ai, ai-worker, ocr-consumer 같은 서비스 프로세스와 metrics endpoint | `BackendInstanceDown`, 일부 `TargetDown` |
| 3계층: 사용자/비즈니스 | 사용자가 실제 기능을 정상적으로 사용할 수 있는지 확인하는 end-to-end 관점 | 현재 없음 |

현재 알림으로 확인할 수 있는 것은 다음과 같다.

```text
서버 리소스가 임계치를 넘었는지
주요 컨테이너가 재시작되었는지
backend, nginx, Redis, AI 계층의 metrics endpoint를 수집할 수 있는지
Prometheus와 Alertmanager가 알림을 처리할 수 있는지
```

아직 확인하지 않는 것은 다음과 같다.

```text
사용자가 https://zeromemo.site 첫 화면에 정상 접근할 수 있는지
로그인, 회원가입, 메모 생성 같은 핵심 사용자 흐름이 성공하는지
OCR 요청을 넣었을 때 실제 결과가 정상적으로 돌아오는지
n8n 자동화가 최종 알림 채널까지 메시지를 정상 발송하는지
```

3계층 알림을 추가하려면 blackbox-exporter나 synthetic check를 별도로 구성한다.

예시:

| Alert | Method | Purpose |
| --- | --- | --- |
| `PublicSiteDown` | blackbox-exporter로 `https://zeromemo.site` HTTP 상태 확인 | 사용자가 웹 첫 화면에 접근 가능한지 확인 |
| `CoreUserFlowFailed` | synthetic check로 로그인/메모 생성 API 호출 | 핵심 사용자 흐름이 실제로 성공하는지 확인 |
| `OcrFlowFailed` | synthetic check로 OCR 테스트 요청 실행 | OCR 기능이 end-to-end로 동작하는지 확인 |

## n8n Workflow

n8n에서 Webhook Trigger를 하나 만든다.

- Method: `POST`
- Path: `prometheus/alerts`
- Production URL: `https://n8n.zeromemo.site/webhook/prometheus/alerts`
- Alertmanager internal URL: `http://n8n:5678/webhook/prometheus/alerts`

Webhook Trigger 다음에는 Slack, Discord, Email 같은 실제 알림 채널 노드를 연결한다. Alertmanager payload의 주요 필드는 다음과 같다.

```json
{
  "status": "firing",
  "alerts": [
    {
      "status": "firing",
      "labels": {
        "alertname": "TargetDown",
        "severity": "critical",
        "job": "backend"
      },
      "annotations": {
        "summary": "backend target is down",
        "description": "Prometheus cannot scrape backend target backend-blue:8080 for more than 2 minutes."
      },
      "startsAt": "2026-04-30T00:00:00Z"
    }
  ]
}
```

알림 메시지는 n8n Code 노드 또는 Set 노드에서 아래 값 위주로 조합하면 된다.

```text
status
alerts[0].labels.alertname
alerts[0].labels.severity
alerts[0].annotations.summary
alerts[0].annotations.description
alerts[0].startsAt
```

## Deploy

```bash
docker compose -f docker-compose.deploy.yml up -d alertmanager prometheus grafana
```

이미 Prometheus가 떠 있다면 설정을 반영하기 위해 재시작한다.

```bash
docker compose -f docker-compose.deploy.yml restart prometheus alertmanager
```

## Validate

로컬에서 설정 문법을 확인한다.

```bash
docker compose -f docker-compose.deploy.yml config --quiet
docker run --rm --entrypoint promtool -v ${PWD}/infra/monitoring/prometheus:/etc/prometheus prom/prometheus:v2.54.1 check config /etc/prometheus/prometheus.yml
docker run --rm --entrypoint amtool -v ${PWD}/infra/monitoring/alertmanager:/etc/alertmanager prom/alertmanager:v0.27.0 check-config /etc/alertmanager/alertmanager.yml
```

운영 서버에서 Alertmanager와 Prometheus 상태를 확인한다.

```bash
docker compose -f docker-compose.deploy.yml ps alertmanager prometheus
docker logs --tail 100 alertmanager
docker logs --tail 100 prometheus
```

Prometheus UI의 `Alerts` 화면에서 rule 상태를 확인한다.

```text
https://grafana.zeromemo.site
```

Grafana가 아니라 Prometheus UI를 직접 열고 싶다면 nginx 노출 설정이 별도로 필요하다. 현재 구성은 Prometheus와 Alertmanager를 외부에 직접 공개하지 않는다.
