<!-- infra/monitoring/grafana/dashboards/Redis.md -->
<!-- Grafana 대시보드 Redis JSON 파일을 설명하는 파일입니다. -->

## Redis Overview

```text
infra/monitoring/grafana/dashboards/redis-overview.json
```

Redis의 운영 상태와 캐시 품질을 확인하는 대시보드입니다.

현재 Redis는 캐시와 큐 용도로 함께 사용하므로, Redis 인스턴스 상태, 메모리, 클라이언트 연결, 명령 처리량, 캐시 hit/miss, key eviction을 중심으로 표시합니다.

### 표시 지표

| 패널 | PromQL 기준 지표 | 설명 |
| --- | --- | --- |
| Redis UP | `redis_up{job="redis"}` | Redis exporter가 Redis에 정상 연결해 메트릭을 수집할 수 있는지 표시합니다. |
| Memory Usage Ratio | `redis_memory_used_bytes / redis_memory_max_bytes` | Redis 최대 메모리 대비 현재 사용률을 표시합니다. `maxmemory`가 미설정이면 0%로 표시합니다. |
| Memory Used | `redis_memory_used_bytes`, `redis_memory_max_bytes` | Redis 현재 메모리 사용량과 최대 메모리 설정값을 표시합니다. |
| Clients | `redis_connected_clients`, `redis_blocked_clients` | Redis에 연결된 클라이언트 수와 blocking 상태의 클라이언트 수를 표시합니다. |
| Commands Processed | `redis_commands_processed_total` | Redis가 처리하는 초당 명령 수를 표시합니다. |
| Cache Hit Ratio | `redis_keyspace_hits_total / (hits + misses)` | Redis 캐시 요청 중 hit 비율을 표시합니다. |
| Cache Hits and Misses | `redis_keyspace_hits_total`, `redis_keyspace_misses_total` | 초당 cache hit, miss 발생량을 표시합니다. |
| Evicted and Expired Keys | `redis_evicted_keys_total`, `redis_expired_keys_total` | 초당 eviction, expiration 발생량을 표시합니다. |

### 지표 의미

1. Redis UP

   - 의미: Redis exporter가 Redis 서버에 연결해 메트릭을 수집할 수 있는지 나타냅니다.
   - 값: `1`은 `UP`, `0`은 `DOWN`을 의미합니다.
   - 확인 포인트: Redis 컨테이너와 redis-exporter 컨테이너가 모두 정상인지 확인합니다.
   - 이상 징후: `DOWN`이면 Redis 종료, 네트워크 문제, exporter 설정 오류를 의심할 수 있습니다.

2. Memory Usage Ratio

   - 의미: Redis 최대 메모리 대비 현재 사용 중인 메모리 비율을 나타냅니다.
   - 확인 포인트: 메모리 사용률이 지속적으로 증가하는지 확인합니다.
   - 이상 징후: 사용률이 높게 유지되면 캐시 key 증가, TTL 부재, 큐 backlog 증가를 의심할 수 있습니다.
   - 주의: Redis를 큐로도 쓰는 경우 메모리 부족으로 key eviction이 발생하면 작업 데이터 유실 위험이 생길 수 있습니다.
   - 참고: Redis `maxmemory`가 설정되지 않으면 최대 메모리 값이 0으로 수집됩니다. 이 경우 비율을 계산할 수 없으므로 대시보드는 0%로 표시합니다.

3. Memory Used

   - 의미: Redis가 실제로 사용 중인 메모리와 설정된 최대 메모리를 나타냅니다.
   - 확인 포인트: `used`가 `max`에 가까워지는지 확인합니다.
   - 이상 징후: 메모리 사용량이 계속 증가하고 줄지 않으면 TTL 누락, 큐 적체, 비정상 key 증가를 의심할 수 있습니다.
   - 참고: `max`가 비정상적으로 보이지 않으면 Redis `maxmemory` 설정을 확인해야 합니다.

4. Clients

   - 의미: Redis에 연결된 클라이언트 수와 blocked client 수를 나타냅니다.
   - `connected clients`: Redis에 연결된 클라이언트 수입니다.
   - `blocked clients`: blocking 명령을 기다리는 클라이언트 수입니다.
   - 이상 징후: connected clients가 급증하면 커넥션 누수나 과도한 워커 증가를 의심할 수 있습니다.
   - 이상 징후: blocked clients가 계속 증가하면 큐 처리 지연이나 blocking command 대기 문제를 의심할 수 있습니다.

5. Commands Processed

   - 의미: Redis가 초당 처리하는 명령 수를 나타냅니다.
   - 확인 포인트: Redis 요청량이 평소보다 급증하거나 급감하는지 확인합니다.
   - 이상 징후: 명령 수가 급증하면 캐시 반복 조회, 큐 작업 폭증, 비정상 요청 증가를 의심할 수 있습니다.
   - 이상 징후: 명령 수가 갑자기 0에 가까워지면 애플리케이션과 Redis 연결 문제를 확인해야 합니다.

6. Cache Hit Ratio

   - 의미: 캐시 조회 중 hit 비율을 나타냅니다.
   - 계산: `hits / (hits + misses)`입니다.
   - 확인 포인트: 캐시가 실제로 효과를 내고 있는지 확인합니다.
   - 이상 징후: hit ratio가 낮으면 TTL이 너무 짧거나, 캐시 key 설계가 부적절하거나, 캐시 대상이 적절하지 않을 수 있습니다.
   - 참고: 아직 cache hit/miss가 없으면 0으로 표시될 수 있습니다.

7. Cache Hits and Misses

   - 의미: 초당 cache hit와 miss 발생량을 나타냅니다.
   - 확인 포인트: hit와 miss의 변화 추이를 함께 확인합니다.
   - 이상 징후: misses가 갑자기 증가하면 캐시 무효화, TTL 만료, key 변경, 배포 후 캐시 전략 변경을 의심할 수 있습니다.
   - 참고: hit ratio와 함께 봐야 캐시 품질을 판단하기 쉽습니다.

8. Evicted and Expired Keys

   - 의미: Redis key가 eviction 또는 expiration으로 제거되는 속도를 나타냅니다.
   - `evicted`: 메모리 부족이나 eviction policy에 의해 강제로 제거된 key입니다.
   - `expired`: TTL 만료로 정상 제거된 key입니다.
   - 이상 징후: evicted가 증가하면 Redis 메모리가 부족하거나 maxmemory policy가 작동하고 있다는 의미입니다.
   - 주의: Redis를 큐로도 사용하는 경우 evicted 증가 여부는 반드시 확인해야 합니다. 큐 데이터가 eviction 대상이 되면 작업 유실 위험이 있습니다.

### 참고

Redis exporter는 Redis 자체가 Prometheus 형식의 `/metrics` 엔드포인트를 제공하지 않기 때문에 사용합니다.

현재 Redis는 캐시와 큐 용도로 함께 사용하므로, 기본 Redis 지표만으로 큐 backlog나 실패 작업 수를 정확히 알기는 어렵습니다.

큐 상태를 정확히 보려면 추후 큐 이름과 자료구조에 맞춰 별도 메트릭을 추가해야 합니다.
