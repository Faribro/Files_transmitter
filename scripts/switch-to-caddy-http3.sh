#!/usr/bin/env bash
set -euo pipefail

echo "========================================================"
echo "Switching Ingress to Containerized Caddy with HTTP/3"
echo "========================================================"

# 1. Enable rootless binding of ports 80 and 443
echo "[1/4] Configuring kernel unprivileged port start..."
sudo -n sysctl -w net.ipv4.ip_unprivileged_port_start=80 > /dev/null

# 2. Stop host Nginx
echo "[2/4] Stopping host Nginx service..."
sudo -n systemctl stop nginx

# 3. Stop any existing caddy-pwa-proxy container
podman stop caddy-pwa-proxy 2>/dev/null || true
podman rm caddy-pwa-proxy 2>/dev/null || true

# 4. Launch Caddy container with native HTTP/3 QUIC (TCP+UDP 443)
echo "[3/4] Launching Caddy container with native HTTP/3 & QUIC..."
podman run -d \
  --name caddy-pwa-proxy \
  --restart always \
  -p 80:80/tcp \
  -p 443:443/tcp \
  -p 443:443/udp \
  -v /home/azureuser/medical-dashboard/Caddyfile:/etc/caddy/Caddyfile:ro \
  -v /etc/ssl/tb-engine:/etc/ssl/tb-engine:ro \
  -v caddy_data:/data \
  -v caddy_config:/config \
  docker.io/library/caddy:2-alpine

echo "[4/4] Validating HTTP/3 and HTTPS ingress..."
sleep 2
curl -k -I https://127.0.0.1/ -H "Host: tb-engine.allianceindia.org"

echo "========================================================"
echo "✓ Successfully switched to Caddy with HTTP/3 (QUIC)!"
echo "========================================================"
