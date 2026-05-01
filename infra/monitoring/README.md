<!-- infra/monitoring/README.md -->

# Monitoring Directory

Prometheus, Alertmanager, Grafana 기반 모니터링 설정을 관리하는 디렉터리입니다.

## Directory

```text
infra/
  monitoring/
    README.md
    MONITORING_STACK.md
    MONITORING_LAYERS.md
    ALERTING.md
    prometheus/
      prometheus.yml
      rules/
        service-alerts.yml
    alertmanager/
      alertmanager.yml
    grafana/
      provisioning/
        datasources/
          prometheus.yml
        dashboards/
          dashboards.yml
      dashboards/
        Backend.md
        Infrastructure.md
        Redis.md
        Nginx.md
        AI.md
        backend-overview.json
        infrastructure-overview.json
        redis-overview.json
        nginx-overview.json
        ai-overview.json
```

## Files

### `prometheus/prometheus.yml`

Prometheus 메인 설정 파일입니다.

- scrape 주기와 평가 주기를 설정합니다.
- backend, Redis, nginx, AI, node-exporter, cAdvisor 지표를 수집합니다.
- Alertmanager 연동과 alert rule 파일 경로를 설정합니다.

### `prometheus/rules/service-alerts.yml`

운영 장애 감지를 위한 Prometheus alert rule 파일입니다.

- 서비스 DOWN
- backend blue/green 인스턴스 DOWN
- nginx/Redis 수집 실패
- 호스트 CPU, 메모리, 디스크 사용률 증가
- 주요 컨테이너 재시작 및 메모리 사용률 증가

### `alertmanager/alertmanager.yml`

Prometheus에서 발생한 alert를 받아 n8n Webhook으로 전달하는 Alertmanager 설정 파일입니다.

기본 receiver는 다음 내부 URL을 사용합니다.

```text
http://n8n:5678/webhook/prometheus/alerts
```

### `grafana/provisioning/datasources/prometheus.yml`

Grafana가 Prometheus를 datasource로 자동 등록하기 위한 provisioning 파일입니다.

### `grafana/provisioning/dashboards/dashboards.yml`

Grafana가 dashboard JSON 파일을 자동 로드하기 위한 provisioning 파일입니다.

### `grafana/dashboards/`

Grafana dashboard JSON과 각 dashboard 설명 문서를 보관합니다.

## Docs

```text
infra/monitoring/MONITORING_STACK.md
infra/monitoring/MONITORING_LAYERS.md
infra/monitoring/ALERTING.md
```

`ALERTING.md`에는 Prometheus alert rule, Alertmanager, n8n Webhook 연동 방법과 검증 명령이 정리되어 있습니다.

## Compose

운영 배포 파일은 `docker-compose.deploy.yml`입니다.

```text
prometheus
alertmanager
grafana
node-exporter
cadvisor
redis-exporter
nginx-exporter
```

Prometheus와 Alertmanager는 외부로 직접 노출하지 않고 Docker 내부 네트워크에서만 사용합니다. Grafana는 nginx를 통해 `grafana.zeromemo.site`로 접근합니다.
