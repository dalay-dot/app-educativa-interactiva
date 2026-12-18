#!/usr/bin/env bash
# Despliegue idempotente en el VPS. Uso: infra/deploy.sh   (desde la raíz del repo, en el servidor)
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f infra/.env.prod ] || { echo "Falta infra/.env.prod (ver .env.prod.example)"; exit 1; }
chmod 600 infra/.env.prod

TAG=$(git rev-parse --short HEAD 2>/dev/null || date +%s)
export TAG
docker build -t "wamuna-api:${TAG}" -t wamuna-api:latest services/api
docker compose --env-file infra/.env.prod -f infra/compose.prod.yml up -d --remove-orphans
docker compose --env-file infra/.env.prod -f infra/compose.prod.yml ps
