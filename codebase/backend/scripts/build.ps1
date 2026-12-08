param(
    [ValidateSet('api', 'embedded')]
    [string]$Mode = 'embedded',
    [switch]$Prod
)

$ErrorActionPreference = 'Stop'
$BackendRoot = Split-Path -Parent $PSScriptRoot
$FrontendRoot = Resolve-Path (Join-Path $BackendRoot '..\planape.web.app')

Write-Host "==> Building PlanApe Backend (mode: $Mode, prod: $Prod)"

Push-Location $BackendRoot
try {
    if ($Prod) {
        composer install --no-dev --optimize-autoloader --no-interaction
    } else {
        composer install --no-interaction
    }

    if ($Mode -eq 'embedded') {
        Write-Host "==> Building React+Vite PWA into backend/public..."
        Push-Location $FrontendRoot
        try {
            if (!(Test-Path 'node_modules')) { npm ci }
            npm run build:embedded
        } finally {
            Pop-Location
        }
    } else {
        Write-Host "==> Cleaning embedded FE artifacts for API-only backend..."
        node scripts/clean-embedded.mjs
    }

    php artisan optimize:clear
    php artisan migrate --force
    php artisan db:seed --force

    if ($Prod) {
        php artisan optimize
    }

    Write-Host "==> Build finished successfully."
} finally {
    Pop-Location
}
