<!-- infra/monitoring/MONITORING_STACK.md -->
<!-- Prometheus와 Grafana 기반 모니터링 스택의 개념, 대안, 선택 이유를 설명하는 기술 문서입니다. -->

# Monitoring

이 문서는 Prometheus와 Grafana를 기반으로 한 모니터링 스택의 개념, 선택 가능한 대안, 그리고 현재 구성을 선택한 이유를 정리한다.

## 목적

운영 환경에서는 서비스가 단순히 실행 중인지뿐 아니라, 어떤 상태로 동작하고 있는지를 지속적으로 확인할 수 있어야 한다.

모니터링 환경의 목적은 다음과 같다.

```text
서비스 생존 상태 확인
요청량과 응답 시간 확인
에러율 확인
서버와 애플리케이션 리소스 사용량 확인
장애 발생 시 원인 분석에 필요한 지표 확보
```

이를 위해 메트릭을 수집하는 시스템과, 수집된 메트릭을 사람이 보기 좋은 형태로 시각화하는 시스템을 분리해서 구성한다.

```text
Metric source
      ↓
Prometheus
      ↓
Grafana
```

## Prometheus

Prometheus는 메트릭 수집, 저장, 조회를 담당하는 오픈소스 모니터링 시스템이다.

Prometheus의 핵심 역할은 다음과 같다.

```text
수집 대상에서 메트릭 가져오기
시계열 데이터로 저장하기
PromQL을 통해 메트릭 조회하기
알림 조건 평가하기
```

Prometheus는 일반적으로 pull 방식을 사용한다. 즉, 서비스가 메트릭 엔드포인트를 노출하면 Prometheus가 정해진 주기마다 해당 엔드포인트에 요청을 보내 메트릭을 가져온다. 이 과정을 scrape라고 한다.

예를 들어 어떤 서비스가 `/metrics` 같은 엔드포인트를 제공하면 Prometheus는 주기적으로 해당 엔드포인트를 호출해 CPU 사용량, 요청 수, 응답 시간, 에러 수 같은 데이터를 저장한다.

Prometheus가 저장하는 데이터는 시계열 데이터다.

```text
metric name + label set + timestamp + value
```

예를 들면 다음과 같은 형태다.

```text
http_requests_total{job="backend", status="500"} 12
```

여기서 `http_requests_total`은 메트릭 이름이고, `job`, `status`는 라벨이다. 라벨을 사용하면 같은 메트릭도 서비스, 인스턴스, 상태 코드, 환경별로 나눠서 분석할 수 있다.

## Grafana

Grafana는 메트릭을 시각화하는 오픈소스 대시보드 도구다.

Grafana 자체가 메트릭을 수집하거나 저장하는 것은 아니다. Prometheus 같은 데이터 소스에 쿼리를 보내고, 그 결과를 그래프, 표, 게이지, 상태 패널 등으로 표현한다.

Grafana의 핵심 역할은 다음과 같다.

```text
Prometheus 같은 데이터 소스 연결
PromQL 쿼리 실행
대시보드와 패널 구성
운영자가 보기 쉬운 형태로 지표 시각화
팀 단위 대시보드 공유
```

Prometheus만으로도 메트릭 조회는 가능하지만, 운영자가 매번 PromQL을 직접 입력해서 상태를 확인하는 것은 비효율적이다. Grafana를 함께 사용하면 주요 지표를 대시보드로 고정해두고 반복적으로 확인할 수 있다.

## 현재 구성

현재 모니터링 스택은 다음 흐름을 기준으로 구성한다.

```text
Metric source
      ↓
Prometheus
      ↓
Grafana
```

각 도구의 책임은 명확히 분리한다.

```text
Prometheus
= 메트릭 수집, 저장, PromQL 조회

Grafana
= Prometheus에 저장된 메트릭 시각화
```

설정 파일은 다음 위치에 둔다.

```text
infra/monitoring/prometheus/
infra/monitoring/grafana/
```

Prometheus 설정과 Grafana 설정을 애플리케이션 코드와 분리해 `infra/monitoring` 아래에 둔 이유는, 모니터링이 특정 애플리케이션 기능이 아니라 운영 인프라의 일부이기 때문이다.

## 대안 기술 스택

모니터링 환경을 구성할 때 선택할 수 있는 대안은 여러 가지가 있다.

| 기술 스택 | 주요 목적 | 장점 | 단점 | 현재 프로젝트 적합도 |
| --- | --- | --- | --- | --- |
| Prometheus + Grafana | 메트릭 수집과 시각화 | 오픈소스 생태계가 크고, Docker Compose 환경에서 구성하기 쉬우며, Spring Boot와 exporter 연동이 좋다. | PromQL 학습이 필요하고, 로그와 트레이싱은 별도 도구가 필요하다. | 높음. 초기 운영 메트릭 수집과 시각화 목적에 가장 적합하다. |
| ELK Stack | 로그 수집, 검색, 분석 | 대량 로그 검색과 조건별 분석에 강하고 Kibana로 시각화할 수 있다. | 메트릭 중심 모니터링에는 무겁고, 초기 구성과 운영 리소스 부담이 크다. | 중간. 로그 분석 목적이면 적합하지만 초기 메트릭 모니터링 용도로는 과하다. |
| OpenTelemetry Collector + Grafana Stack | 메트릭, 로그, 트레이스 통합 수집 | 벤더 중립적인 관측성 파이프라인을 만들 수 있고, 분산 추적까지 확장하기 좋다. | 초기 학습 비용이 높고, 단순 메트릭 모니터링에는 구성이 복잡하다. | 중간. 추후 통합 관측성이 필요할 때 확장 후보로 적합하다. |
| CloudWatch | AWS 기반 메트릭, 로그, 알림 관리 | AWS 서비스와 기본 연동이 좋고 별도 서버 운영 부담이 적다. | AWS 종속성이 생기고, 사용량에 따라 비용이 증가할 수 있다. | 중간. AWS 리소스 중심 운영이면 좋지만 현재 Docker Compose 기반 구성과는 결이 다르다. |
| Datadog, New Relic | SaaS 기반 APM과 통합 관측성 | APM, 로그, 메트릭, 트레이싱을 통합 제공하고 초기 사용성이 좋다. | 비용이 발생하고 벤더 종속성이 생기며 데이터가 외부 SaaS로 전송된다. | 낮음에서 중간. 빠른 도입에는 좋지만 초기 프로젝트의 비용과 학습 목적에는 덜 적합하다. |

### Prometheus + Grafana

현재 선택한 구성이다.

장점은 다음과 같다.

```text
오픈소스 생태계가 크다
Spring Boot, Redis, Nginx, Docker 등과 연동 자료가 많다
PromQL로 세밀한 메트릭 조회가 가능하다
Grafana 대시보드 템플릿이 풍부하다
컨테이너 환경에서 구성하기 쉽다
벤더 종속성이 낮다
```

단점은 다음과 같다.

```text
PromQL 학습이 필요하다
로그와 트레이싱은 별도 도구가 필요하다
장기 보관이나 고가용성은 추가 구성이 필요하다
```

### ELK Stack

ELK는 Elasticsearch, Logstash, Kibana 조합이다.

주로 로그 수집과 검색에 강하다.

장점은 다음과 같다.

```text
로그 검색과 분석에 강하다
대량 로그를 조건별로 조회하기 좋다
Kibana를 통한 시각화가 가능하다
```

단점은 다음과 같다.

```text
메트릭 중심 모니터링에는 Prometheus보다 무겁다
운영 리소스 사용량이 크다
초기 구성이 복잡하다
시계열 메트릭과 알림 중심 운영에는 별도 설계가 필요하다
```

따라서 서비스 상태, 요청량, 응답 시간, JVM, 컨테이너 메트릭을 먼저 보려는 목적에는 Prometheus + Grafana가 더 적합하다.

### OpenTelemetry Collector + Grafana Stack

OpenTelemetry는 메트릭, 로그, 트레이스를 표준화된 방식으로 수집하기 위한 관측성 프레임워크다.

장점은 다음과 같다.

```text
메트릭, 로그, 트레이스를 하나의 표준으로 다룰 수 있다
벤더 중립적인 수집 파이프라인을 만들 수 있다
분산 추적까지 확장하기 좋다
```

단점은 다음과 같다.

```text
초기 학습 비용이 높다
현재 필요한 단순 메트릭 모니터링에는 구성이 과할 수 있다
Collector, backend storage, visualization 구성을 별도로 설계해야 한다
```

초기 운영 모니터링을 빠르게 구축하는 단계에서는 Prometheus + Grafana가 더 단순하다. 추후 분산 추적이나 로그까지 통합 관측성이 필요해지면 OpenTelemetry를 추가하는 방식이 적절하다.

### CloudWatch

AWS 환경에서는 CloudWatch를 사용할 수 있다.

장점은 다음과 같다.

```text
AWS 서비스와 기본 연동이 좋다
별도 서버 운영 부담이 적다
알림, 로그, 메트릭을 AWS 안에서 관리할 수 있다
```

단점은 다음과 같다.

```text
AWS 종속성이 생긴다
세밀한 애플리케이션 메트릭 구성은 별도 작업이 필요하다
대시보드와 쿼리 경험이 Grafana보다 제한적으로 느껴질 수 있다
사용량에 따라 비용이 증가한다
```

현재 구성은 Docker Compose 기반으로 애플리케이션과 인프라를 관리하고 있으므로, 오픈소스 기반의 Prometheus + Grafana 구성이 더 자연스럽다.

### Datadog, New Relic 같은 SaaS APM

상용 관측성 플랫폼을 사용하는 방법도 있다.

장점은 다음과 같다.

```text
초기 사용성이 좋다
APM, 로그, 메트릭, 트레이싱을 통합 제공한다
대시보드와 알림 기능이 강력하다
운영 부담이 낮다
```

단점은 다음과 같다.

```text
비용이 발생한다
데이터가 외부 SaaS로 전송된다
벤더 종속성이 생긴다
팀이 직접 모니터링 구조를 이해하기 어려워질 수 있다
```

초기 프로젝트 단계에서는 비용과 벤더 종속성을 줄이고, 팀이 직접 운영 구조를 이해할 수 있는 Prometheus + Grafana 구성이 더 적합하다.

## Prometheus와 Grafana를 선택한 이유

현재 구성에서 Prometheus와 Grafana를 선택한 이유는 다음과 같다.

```text
1. 운영 메트릭 수집과 시각화 역할을 명확히 분리할 수 있다
2. Docker Compose 환경에서 쉽게 실행할 수 있다
3. Spring Boot, Redis, Nginx, 컨테이너 메트릭으로 확장하기 쉽다
4. 오픈소스 기반이라 비용 부담이 적다
5. Grafana 대시보드를 코드로 관리할 수 있다
6. 팀원이 메트릭 수집 흐름을 직접 이해하고 운영 경험을 쌓기 좋다
```

Prometheus는 수집과 저장에 집중하고, Grafana는 시각화에 집중한다. 두 도구의 책임이 분리되어 있어 구성과 운영 방식이 단순하다.

또한 현재 프로젝트는 Docker Compose 기반으로 운영 서비스를 관리하고 있다. Prometheus와 Grafana도 컨테이너로 쉽게 실행할 수 있고, 설정 파일을 `infra/monitoring` 아래에서 함께 관리할 수 있다.

초기에는 Prometheus와 Grafana만으로 핵심 메트릭을 확인하고, 이후 필요에 따라 exporter, alertmanager, 로그 수집, 트레이싱 도구를 단계적으로 추가할 수 있다.

## 결론

현재 단계에서는 Prometheus + Grafana 구성이 가장 적합하다.

이 구성은 초기 구축이 단순하고, 운영 메트릭을 확인하기에 충분하며, 현재처럼 Spring Boot 백엔드, Redis, 서버, 컨테이너 메트릭으로 확장하기 쉽다. 이후 필요하면 Nginx, 알림, 로그, 트레이싱 영역으로도 단계적으로 확장할 수 있다.

ELK, OpenTelemetry, CloudWatch, Datadog 같은 대안도 사용할 수 있지만, 현재 목적이 애플리케이션과 인프라의 기본 운영 메트릭을 빠르게 수집하고 시각화하는 것이라면 Prometheus + Grafana가 가장 현실적인 선택이다.
