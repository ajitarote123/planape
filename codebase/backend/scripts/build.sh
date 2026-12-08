#!/usr/bin/env bash
set -euo pipefail

MODE="embedded"
PROD=false

for arg in "$@"; do
  case "$arg" in
    --mode=api) MODE="api" ;;
    --mode=embedded) MODE="embedded" ;;
    --prod) PROD=true ;;
    *) echo "Unknown option: $arg"; exit 1 ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
FRONTEND_ROOT="$(cd "$BACKEND_ROOT/../planape.web.app" && pwd)"

echo "==> Building PlanApe Backend (mode: $MODE, prod: $PROD)"

cd "$BACKEND_ROOT"

if [ "$PROD" = true ]; then
  composer install --no-dev --optimize-autoloader --no-interaction --prefer-dist
else
  composer install --no-interaction --prefer-dist
fi

if [ "$MODE" = "embedded" ]; then
  echo "==> Building React+Vite PWA into backend/public..."
  cd "$FRONTEND_ROOT"
  if [ ! -d node_modules ]; then
    npm ci
  fi
  npm run build:embedded
  cd "$BACKEND_ROOT"
else
  echo "==> Cleaning embedded FE artifacts for API-only backend..."
  node scripts/clean-embedded.mjs
fi

php artisan optimize:clear
php artisan migrate --force
php artisan db:seed --force

if [ "$PROD" = true ]; then
  php artisan optimize
fi

echo "==> Build finished successfully."
