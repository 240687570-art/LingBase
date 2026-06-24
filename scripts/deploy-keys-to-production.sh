#!/bin/bash
# Deploy payment keys and production env to server
set -e

SERVER_IP="123.57.62.22"
SERVER_USER="root"
LOCAL_PROJECT_PATH="$(cd "$(dirname "$0")/.." && pwd)"
REMOTE_PATH="/opt/lingbase"

echo "=== Deploying payment keys to production ==="
echo "Server: ${SERVER_USER}@${SERVER_IP}"

echo "[1/3] Uploading WeChat Pay keys..."
ssh ${SERVER_USER}@${SERVER_IP} "mkdir -p ${REMOTE_PATH}/.private/wechat-pay"
rsync -avz --delete -e ssh "${LOCAL_PROJECT_PATH}/.private/wechat-pay/" "${SERVER_USER}@${SERVER_IP}:${REMOTE_PATH}/.private/wechat-pay/"
echo "  WeChat Pay keys synced."

echo "[2/3] Uploading production env..."
rsync -avz -e ssh "${LOCAL_PROJECT_PATH}/infra/production/.env.production" "${SERVER_USER}@${SERVER_IP}:${REMOTE_PATH}/infra/production/.env.production"
echo "  Production env synced."

echo "[3/3] Verifying deployed files..."
ssh ${SERVER_USER}@${SERVER_IP} "cd /opt/lingbase && echo 'WeChat keys:' && ls -la .private/wechat-pay/ | grep pem && echo 'Env SMS:' && grep SMS_PROVIDER infra/production/.env.production && echo 'Env WECHAT:' && grep -c WECHAT_ infra/production/.env.production && echo 'Env ALIPAY:' && grep -c ALIPAY_ infra/production/.env.production"

echo "=== Key deployment complete ==="
echo "Next: docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build api"
