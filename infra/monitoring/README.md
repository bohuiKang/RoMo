<!-- infra/monitoring/README.md -->
<!-- 모니터링 디렉터리 구조와 각 설정 파일의 역할을 설명하는 문서입니다. -->

# Monitoring Directory

이 디렉터리는 Prometheus와 Grafana 기반 모니터링 설정을 관리한다.

## 디렉터리 구조

```text
infra/
  monitoring/
    README.md
    MONITORING_STACK.md
    MONITORING_LAYERS.md
    prometheus/
      prometheus.yml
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
        backend-overview.json
        infrastructure-overview.json
        redis-overview.json
```

## 파일 역할

### `README.md`

```text
infra/monitoring/README.md
```

모니터링 디렉터리 구조와 각 파일의 역할을 설명하는 문서다.

### `MONITORING_STACK.md`

```text
infra/monitoring/MONITORING_STACK.md
```

Prometheus와 Grafana의 개념, 대안 기술 스택, 현재 구성을 선택한 이유를 설명하는 기술 문서다.

### `MONITORING_LAYERS.md`

```text
infra/monitoring/MONITORING_LAYERS.md
```

모니터링을 인프라 계층, 애플리케이션 계층, 비즈니스/사용자 계층으로 나누어 각 계층에서 확인해야 할 지표를 설명하는 문서다.

### `prometheus.yml`

```text
infra/monitoring/prometheus/prometheus.yml
```

Prometheus 메인 설정 파일이다.

Prometheus가 어떤 대상을 어떤 주기로 수집할지 정의한다.

현재 역할은 다음과 같다.

```text
Prometheus 자기 자신 메트릭 수집
backend-blue 메트릭 수집
backend-green 메트릭 수집
Redis exporter 메트릭 수집
node_exporter 메트릭 수집
cAdvisor 메트릭 수집
```

### `datasources/prometheus.yml`

```text
infra/monitoring/grafana/provisioning/datasources/prometheus.yml
```

Grafana datasource 자동 등록 설정 파일이다.

Grafana가 실행될 때 Prometheus를 기본 데이터 소스로 등록한다.

이 파일이 있으면 Grafana UI에서 Prometheus datasource를 매번 수동으로 추가하지 않아도 된다.

### `dashboards/dashboards.yml`

```text
infra/monitoring/grafana/provisioning/dashboards/dashboards.yml
```

Grafana dashboard provider 설정 파일이다.

Grafana가 지정된 디렉터리에서 dashboard JSON 파일을 자동으로 읽도록 설정한다.

현재 dashboard JSON을 읽는 컨테이너 내부 경로는 다음과 같다.

```text
/var/lib/grafana/dashboards
```

Docker Compose에서는 이 경로가 아래 로컬 디렉터리와 연결된다.

```text
infra/monitoring/grafana/dashboards/
```

### `grafana/dashboards/Backend.md`

```text
infra/monitoring/grafana/dashboards/Backend.md
```

백엔드 Grafana 대시보드가 표시하는 지표와 각 지표의 의미를 설명하는 문서다.

### `grafana/dashboards/Redis.md`

```text
infra/monitoring/grafana/dashboards/Redis.md
```

Redis Grafana 대시보드가 표시하는 지표와 각 지표의 의미를 설명하는 문서다.

### `grafana/dashboards/Infrastructure.md`

```text
infra/monitoring/grafana/dashboards/Infrastructure.md
```

인프라 Grafana 대시보드가 표시하는 지표와 각 지표의 의미를 설명하는 문서다.

### `backend-overview.json`

```text
infra/monitoring/grafana/dashboards/backend-overview.json
```

Spring Boot 백엔드 운영 상태를 시각화하는 Grafana dashboard JSON 파일이다.

### `redis-overview.json`

```text
infra/monitoring/grafana/dashboards/redis-overview.json
```

Redis 운영 상태와 캐시 품질을 시각화하는 Grafana dashboard JSON 파일이다.

### `infrastructure-overview.json`

```text
infra/monitoring/grafana/dashboards/infrastructure-overview.json
```

운영 서버와 Docker 컨테이너의 인프라 상태를 시각화하는 Grafana dashboard JSON 파일이다.

## Docker Compose 연동

Prometheus, Grafana, exporter들은 운영 compose 파일에서 실행한다.

```text
docker-compose.deploy.yml
```

현재 모니터링 관련 서비스는 다음과 같다.

```text
prometheus
grafana
redis-exporter
node-exporter
cadvisor
```

Prometheus 설정 파일은 컨테이너 내부의 다음 경로로 마운트된다.

```text
./infra/monitoring/prometheus/prometheus.yml
-> /etc/prometheus/prometheus.yml
```

Grafana provisioning 설정은 컨테이너 내부의 다음 경로로 마운트된다.

```text
./infra/monitoring/grafana/provisioning
-> /etc/grafana/provisioning
```

Grafana dashboard 디렉터리는 컨테이너 내부의 다음 경로로 마운트된다.

```text
./infra/monitoring/grafana/dashboards
-> /var/lib/grafana/dashboards
```

Prometheus와 Grafana 데이터는 named volume에 저장한다.

```text
prometheus-data
grafana-data
```

따라서 컨테이너를 재생성해도 Prometheus 수집 데이터와 Grafana 내부 데이터는 유지된다.
