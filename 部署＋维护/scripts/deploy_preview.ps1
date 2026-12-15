$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $root

pnpm run build:preview
if ($LASTEXITCODE -ne 0) { throw "Preview build failed" }

$env:HTTP_PROXY = ""
$env:HTTPS_PROXY = ""
$env:ALL_PROXY = ""
$env:NO_PROXY = "*"

pnpm dlx wrangler deploy --config "wrangler.preview.jsonc"
