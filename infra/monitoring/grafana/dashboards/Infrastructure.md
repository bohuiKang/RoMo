<!-- infra/monitoring/grafana/dashboards/Infrastructure.md -->
<!-- Grafana 대시보드 Infrastructure JSON 파일을 설명하는 파일입니다. -->

## Infrastructure Overview

```text
infra/monitoring/grafana/dashboards/infrastructure-overview.json
```

운영 서버와 Docker 컨테이너의 인프라 상태를 확인하는 대시보드입니다.

서버 자체 상태는 `node_exporter` 지표로 확인하고, 컨테이너별 상태는 `cAdvisor` 지표로 확인합니다.

서비스 컨테이너별 패널은 cAdvisor가 Docker 컨테이너 메타데이터를 함께 노출한다는 전제를 둡니다.

필요한 대표 라벨은 다음과 같습니다.

```text
name
image
container_label_com_docker_compose_service
```

로컬 Docker Desktop 또는 WSL 환경에서는 cAdvisor가 위 라벨 없이 `id` 라벨만 노출할 수 있습니다. 이 경우 Prometheus에는 cAdvisor 지표가 수집되더라도, 컨테이너 이름 기준으로 필터링하는 서비스 컨테이너 패널은 `No data`로 표시될 수 있습니다.

운영 EC2 Docker 환경에서도 같은 문제가 발생하면 다음 중 하나로 조정해야 합니다.

1. cAdvisor Docker 메타데이터 라벨 노출 설정을 보완한다.
2. `id=~"/docker/.+"` 기준 쿼리로 대체한다.
3. Docker API 기반 exporter를 추가해 컨테이너 이름과 상태를 별도로 수집한다.

### 표시 지표

| 패널 | PromQL 기준 지표 | 설명 |
| --- | --- | --- |
| Node Exporter UP | `up{job="node"}` | Prometheus가 node_exporter를 정상 수집하는지 표시합니다. |
| cAdvisor UP | `up{job="cadvisor"}` | Prometheus가 cAdvisor를 정상 수집하는지 표시합니다. |
| Host CPU Usage | `node_cpu_seconds_total` | 운영 서버 전체 CPU 사용률을 표시합니다. |
| Host Memory Usage | `node_memory_MemAvailable_bytes`, `node_memory_MemTotal_bytes` | 운영 서버 전체 메모리 사용률을 표시합니다. |
| Host CPU Usage by Core | `node_cpu_seconds_total` | CPU 코어별 사용률을 표시합니다. |
| Host Memory | `node_memory_MemTotal_bytes`, `node_memory_MemAvailable_bytes` | 운영 서버의 사용 중인 메모리와 사용 가능한 메모리를 표시합니다. |
| Host Filesystem Usage | `node_filesystem_avail_bytes`, `node_filesystem_size_bytes` | 운영 서버 파일시스템 사용률을 표시합니다. |
| Host Network Throughput | `node_network_receive_bytes_total`, `node_network_transmit_bytes_total` | 운영 서버 네트워크 송수신량을 표시합니다. |
| Service Container CPU Usage | `container_cpu_usage_seconds_total` | 주요 서비스 컨테이너의 CPU 사용량을 표시합니다. |
| Service Container Memory Usage | `container_memory_working_set_bytes` | 주요 서비스 컨테이너의 메모리 사용량을 표시합니다. |
| Service Container Network Throughput | `container_network_receive_bytes_total`, `container_network_transmit_bytes_total` | 주요 서비스 컨테이너의 네트워크 송수신량을 표시합니다. |
| Host Root Filesystem Usage | `node_filesystem_avail_bytes`, `node_filesystem_size_bytes` | 운영 서버 루트 파일시스템 사용률을 표시합니다. |
| Host Load Average | `node_load1`, `node_load5`, `node_load15` | 운영 서버 load average를 표시합니다. |
| Host Disk Read/Write Throughput | `node_disk_read_bytes_total`, `node_disk_written_bytes_total` | 운영 서버 디스크 읽기/쓰기 처리량을 표시합니다. |
| Host File Descriptor Usage | `node_filefd_allocated`, `node_filefd_maximum` | 운영 서버 파일 디스크립터 사용률을 표시합니다. |
| Service Container Filesystem I/O | `container_fs_reads_bytes_total`, `container_fs_writes_bytes_total` | 주요 서비스 컨테이너의 파일시스템 읽기/쓰기 처리량을 표시합니다. |

### 지표 의미

1. Node Exporter UP

   - 의미: Prometheus가 운영 서버의 node_exporter를 정상적으로 수집할 수 있는지 나타냅니다.
   - 값: `1`은 `UP`, `0`은 `DOWN`을 의미합니다.
   - 이상 징후: `DOWN`이면 node_exporter 컨테이너 종료, 네트워크 문제, scrape 설정 오류를 의심할 수 있습니다.

2. cAdvisor UP

   - 의미: Prometheus가 cAdvisor를 정상적으로 수집할 수 있는지 나타냅니다.
   - 값: `1`은 `UP`, `0`은 `DOWN`을 의미합니다.
   - 이상 징후: `DOWN`이면 cAdvisor 컨테이너 종료, Docker 호스트 경로 마운트 문제, scrape 설정 오류를 의심할 수 있습니다.

3. Host CPU Usage

   - 의미: 운영 서버 전체 CPU 사용률을 나타냅니다.
   - 확인 포인트: CPU 사용률이 지속적으로 높은지 확인합니다.
   - 이상 징후: CPU 사용률이 높게 유지되면 특정 컨테이너의 과도한 연산, 트래픽 증가, 비정상 루프를 의심할 수 있습니다.

4. Host Memory Usage

   - 의미: 운영 서버 전체 메모리 사용률을 나타냅니다.
   - 확인 포인트: 사용 가능한 메모리가 지속적으로 줄어드는지 확인합니다.
   - 이상 징후: 메모리 사용률이 높게 유지되면 컨테이너 메모리 누수, Redis 메모리 증가, 과도한 워커 실행을 의심할 수 있습니다.

5. Host CPU Usage by Core

   - 의미: CPU 코어별 사용률을 나타냅니다.
   - 확인 포인트: 특정 코어에만 부하가 몰리는지 확인합니다.
   - 이상 징후: 일부 코어만 계속 높으면 단일 스레드 병목이나 특정 프로세스 부하를 의심할 수 있습니다.

6. Host Memory

   - 의미: 운영 서버의 사용 중인 메모리와 사용 가능한 메모리를 나타냅니다.
   - 확인 포인트: available 메모리가 지속적으로 낮아지는지 확인합니다.
   - 이상 징후: 사용 메모리가 계속 증가하면 컨테이너별 메모리 사용량과 함께 확인해야 합니다.

7. Host Filesystem Usage

   - 의미: 운영 서버 파일시스템 사용률을 나타냅니다.
   - 확인 포인트: 루트 디스크나 데이터 디스크 사용률이 높아지는지 확인합니다.
   - 이상 징후: 디스크 사용률이 높으면 Docker image/layer, 로그, Prometheus 데이터, Grafana 데이터 증가를 확인해야 합니다.

8. Host Network Throughput

   - 의미: 운영 서버 네트워크 송수신량을 나타냅니다.
   - 확인 포인트: 평소보다 네트워크 트래픽이 급증하거나 급감하는지 확인합니다.
   - 이상 징후: 수신량 급증은 외부 트래픽 증가나 비정상 요청을, 송신량 급증은 대용량 응답이나 외부 전송 증가를 의심할 수 있습니다.

9. Service Container CPU Usage

   - 의미: 주요 서비스 컨테이너의 CPU 사용량을 나타냅니다.
   - 확인 포인트: `nginx`, `frontend`, `backend-blue`, `backend-green`, `ai`, `deploy-redis`, `n8n`, `jenkins`, 모니터링 컨테이너의 CPU 사용량을 확인합니다.
   - 전제: cAdvisor 지표에 컨테이너 이름 또는 Docker Compose 서비스 라벨이 있어야 합니다.
   - 이상 징후: 특정 컨테이너 CPU가 높게 유지되면 해당 서비스의 요청 증가, 작업 처리 증가, 비정상 루프를 확인해야 합니다.

10. Service Container Memory Usage

   - 의미: 주요 서비스 컨테이너의 메모리 사용량을 나타냅니다.
   - 확인 포인트: 어떤 주요 컨테이너가 서버 메모리를 많이 사용하는지 확인합니다.
   - 전제: cAdvisor 지표에 컨테이너 이름 또는 Docker Compose 서비스 라벨이 있어야 합니다.
   - 이상 징후: 특정 컨테이너 메모리가 계속 증가하면 메모리 누수, 큐 backlog, 캐시 증가를 의심할 수 있습니다.

11. Service Container Network Throughput

   - 의미: 주요 서비스 컨테이너의 네트워크 송수신량을 나타냅니다.
   - 확인 포인트: 어떤 주요 컨테이너가 네트워크를 많이 사용하는지 확인합니다.
   - 전제: cAdvisor 지표에 컨테이너 이름 또는 Docker Compose 서비스 라벨이 있어야 합니다.
   - 이상 징후: 특정 컨테이너 네트워크 사용량이 급증하면 트래픽 증가, 외부 API 호출 증가, 비정상 요청을 의심할 수 있습니다.

12. Host Root Filesystem Usage

   - 의미: 운영 서버 루트 파일시스템 사용률을 나타냅니다.
   - 확인 포인트: 루트 디스크가 얼마나 차 있는지 한눈에 확인합니다.
   - 이상 징후: 사용률이 높으면 Docker image/layer, 로그, Prometheus TSDB 데이터 증가를 확인해야 합니다.

13. Host Load Average

   - 의미: 운영 서버의 작업 대기 부하를 나타냅니다.
   - 확인 포인트: `load1`, `load5`, `load15`를 함께 보고 일시적 부하인지 지속적 부하인지 확인합니다.
   - 이상 징후: CPU 코어 수 대비 load가 높게 유지되면 CPU 병목, I/O 대기, 과도한 프로세스 대기를 의심할 수 있습니다.

14. Host Disk Read/Write Throughput

   - 의미: 운영 서버 디스크 읽기/쓰기 처리량을 나타냅니다.
   - 확인 포인트: 평소보다 디스크 I/O가 급증하는지 확인합니다.
   - 이상 징후: 디스크 쓰기가 급증하면 로그 증가, Prometheus 데이터 저장 증가, 대량 파일 처리 작업을 확인해야 합니다.

15. Host File Descriptor Usage

   - 의미: 운영 서버 파일 디스크립터 사용률을 나타냅니다.
   - 확인 포인트: 파일 또는 네트워크 소켓 사용량이 한계에 가까워지는지 확인합니다.
   - 이상 징후: 사용률이 높으면 커넥션 누수, 파일 핸들 누수, 과도한 동시 연결을 의심할 수 있습니다.

16. Service Container Filesystem I/O

   - 의미: 주요 서비스 컨테이너의 파일시스템 읽기/쓰기 처리량을 나타냅니다.
   - 확인 포인트: 컨테이너별 디스크 read/write가 평소보다 급증하는지 확인합니다.
   - 전제: cAdvisor 지표에 컨테이너 이름 또는 Docker Compose 서비스 라벨이 있어야 합니다.
   - 참고: 현재 cAdvisor 출력에서 `container_fs_usage_bytes`는 컨테이너별 `name`/`image` 라벨 없이 호스트 파일시스템 기준으로만 노출될 수 있어, 서비스 컨테이너 패널에는 `container_fs_reads_bytes_total`, `container_fs_writes_bytes_total`의 rate를 사용합니다.
   - 이상 징후: 특정 컨테이너 파일시스템 I/O가 급증하면 로그 폭증, Prometheus TSDB 쓰기 증가, 대량 파일 처리, 임시 파일 생성 작업을 의심할 수 있습니다.

### 참고

`node_exporter`는 운영 서버 자체의 리소스를 확인하기 위한 exporter입니다.

`cAdvisor`는 Docker 컨테이너별 리소스를 확인하기 위한 exporter입니다.

운영 Docker 버전과 cAdvisor 내부 Docker client API 버전이 맞지 않으면 Docker factory 등록이 실패해 컨테이너 이름, 이미지, Docker Compose 라벨이 누락될 수 있습니다. 이 경우 `up{job="cadvisor"}`는 `1`이어도 서비스 컨테이너 패널은 `No data`로 보일 수 있으므로 cAdvisor 로그에서 `Registration of the docker container factory successfully` 여부를 함께 확인합니다.

인프라 계층 대시보드는 장애 원인이 서버 리소스 부족인지, 특정 컨테이너의 리소스 과사용인지 구분하는 데 사용합니다.
