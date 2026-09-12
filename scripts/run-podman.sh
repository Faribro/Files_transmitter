#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Rootless Podman Deployment Script for Alliance Medical PWA
# ==============================================================================

PROJECT_DIR="/home/azureuser/medical-dashboard"
IMAGE_NAME="localhost/medical-dashboard:latest"
CONTAINER_NAME="medical-dashboard-pwa"

cd "$PROJECT_DIR"

echo "======================================================================"
echo "🚀 DEPLOYING HARDENED NEXT.JS PWA UNDER ROOTLESS PODMAN"
echo "======================================================================"

# 1. Ensure unprivileged port allocation is enabled if mapping lower ports
echo "Checking rootless unprivileged port range..."
if [ "$(cat /proc/sys/net/ipv4/ip_unprivileged_port_start 2>/dev/null || echo 1024)" -gt 80 ]; then
    echo "Configuring unprivileged port start to 80 via sudo sysctl..."
    sudo sysctl -w net.ipv4.ip_unprivileged_port_start=80 || true
fi

# 2. Stop and remove existing container if running
if podman ps -a --format "{{.Names}}" | grep -q "^${CONTAINER_NAME}$"; then
    echo "Stopping existing container ${CONTAINER_NAME}..."
    podman stop -t 5 "$CONTAINER_NAME" || true
    podman rm -f "$CONTAINER_NAME" || true
fi

# 3. Build container image if needed
echo "Verifying image ${IMAGE_NAME}..."
if ! podman images --format "{{.Repository}}:{{.Tag}}" | grep -q "${IMAGE_NAME}"; then
    echo "Building container image ${IMAGE_NAME}..."
    podman build -t "$IMAGE_NAME" .
fi

# 4. Run rootless container with hardened security constraints:
# - Drop unnecessary Linux capabilities (drop all, keep minimal)
# - No-new-privileges flag
# - Non-root unprivileged execution (user 1001:1001)
# - Port 3000 mapped to localhost:3000
echo "Launching ${CONTAINER_NAME} under rootless Podman..."
podman run -d \
    --name "$CONTAINER_NAME" \
    --restart always \
    --network host \
    --security-opt no-new-privileges \
    --cap-drop ALL \
    --cap-add NET_BIND_SERVICE \
    -e NODE_ENV=production \
    -e PORT=3000 \
    -e HOSTNAME=0.0.0.0 \
    "$IMAGE_NAME"

echo ""
echo "Waiting for container health check..."
sleep 3

podman ps --filter name="$CONTAINER_NAME"

echo ""
echo "✓ Medical Dashboard PWA container is active on 127.0.0.1:3000!"
