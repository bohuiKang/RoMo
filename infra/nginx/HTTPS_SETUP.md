# HTTPS Setup Guide

`zeromemo.site` DNS 연결 이후, EC2에서 HTTPS 인증서를 발급하고 Nginx에 적용하는 절차입니다.

## 1. 보안그룹 확인

EC2 인바운드에 아래 포트가 열려 있어야 합니다.

- `80`
- `443`

## 2. 도메인 연결 확인

퍼블릭 DNS가 EC2를 가리키는지 확인합니다.

```bash
ping zeromemo.site
curl ifconfig.me
```

## 3. 포트 사용 여부 확인

```bash
sudo ss -tlnp | grep -E ':80|:443'
```

## 4. Nginx 실행

```bash
sudo docker compose -f docker-compose.deploy.yml up -d nginx
```

## 5. HTTP 응답 확인

```bash
curl -I http://zeromemo.site
```

## 6. Certbot 설치

```bash
sudo apt update
sudo apt install -y certbot
```

## 7. 인증서 발급

`standalone` 방식은 `80` 포트를 사용하므로, Nginx가 이미 `80`을 쓰고 있으면 잠시 내려야 합니다.

```bash
sudo docker compose -f docker-compose.deploy.yml stop nginx
sudo certbot certonly --standalone -d zeromemo.site
sudo docker compose -f docker-compose.deploy.yml start nginx
```

## 8. 인증서 파일 복사

```bash
sudo mkdir -p infra/nginx/certs/zeromemo.site
sudo cp /etc/letsencrypt/live/zeromemo.site/fullchain.pem infra/nginx/certs/zeromemo.site/
sudo cp /etc/letsencrypt/live/zeromemo.site/privkey.pem infra/nginx/certs/zeromemo.site/
```

## 9. Nginx 재시작

```bash
sudo docker compose -f docker-compose.deploy.yml restart nginx
```

## 10. HTTPS 확인

```bash
curl -I https://zeromemo.site
```

정상이라면 `https://zeromemo.site` 로 접속됩니다.
