

## Docker Compose 실행 기준

현재 환경별 실행은 아래 파일을 사용합니다.

`ash
# local
docker compose --env-file .env.local -f docker-compose.local.yml up -d

# dev
docker compose --env-file .env.dev -f docker-compose.dev.yml up -d

# prod
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d
``n
기존 docker-compose.yml, docker-compose.deploy.yml는 legacy 파일이며 신규 실행/배포에는 사용하지 않습니다.

