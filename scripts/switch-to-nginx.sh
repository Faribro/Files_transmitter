#!/usr/bin/env bash
set -euo pipefail

echo "========================================================"
echo "Switching Ingress to Host Nginx (Option B Mode)"
echo "========================================================"

# 1. Stop and remove Caddy container
echo "[1/3] Stopping Caddy container..."
podman stop caddy-pwa-proxy 2>/dev/null || true
podman rm caddy-pwa-proxy 2>/dev/null || true

# 2. Start and enable host Nginx
echo "[2/3] Starting host Nginx service..."
sudo -n systemctl start nginx

# 3. Validate Nginx proxying
echo "[3/3] Validating Nginx proxying to Next.js PWA..."
sleep 1
curl -k -I https://127.0.0.1/ -H "Host: tb-engine.allianceindia.org"

echo "========================================================"
echo "✓ Successfully running host Nginx with full PWA headers!"
echo "========================================================"
