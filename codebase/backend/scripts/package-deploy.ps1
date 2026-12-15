<#
.SYNOPSIS
    Thin PowerShell wrapper for PlanApe Backend Deployment Packager (package-deploy.mjs).
.EXAMPLE
    .\scripts\package-deploy.ps1
    .\scripts\package-deploy.ps1 --type=fresh --frontend=api --vendor=without
    .\scripts\package-deploy.ps1 --type=update --frontend=embedded --vendor=with
#>
$ErrorActionPreference = 'Stop'
$ScriptPath = Join-Path $PSScriptRoot 'package-deploy.mjs'
& node $ScriptPath @args
exit $LASTEXITCODE
