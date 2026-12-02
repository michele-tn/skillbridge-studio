# Refresh the local upstream checkout; does not register global skills.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$vendorRoot = Join-Path $projectRoot '.vendor'
$checkout = Join-Path $vendorRoot 'taste-skill'
$upstream = 'https://github.com/Leonxlnx/taste-skill.git'
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git is required.' }
New-Item -ItemType Directory -Force -Path $vendorRoot | Out-Null
if (Test-Path -LiteralPath $checkout) {
    if (-not (Test-Path -LiteralPath (Join-Path $checkout '.git'))) { throw 'Checkout path is occupied by a non-Git directory.' }
    $origin = git -C $checkout remote get-url origin
    if ($LASTEXITCODE -ne 0 -or $origin -ne $upstream) { throw 'Unexpected upstream origin.' }
    $changes = git -C $checkout status --porcelain
    if ($LASTEXITCODE -ne 0 -or $changes) { throw 'Local changes detected. Commit or stash them before updating; nothing was overwritten.' }
    $branch = git -C $checkout branch --show-current
    if ($LASTEXITCODE -ne 0 -or $branch -ne 'main') { throw 'Expected the upstream main branch.' }
    git -C $checkout pull --ff-only origin main
} else {
    git clone --depth 1 --branch main $upstream $checkout
}
if ($LASTEXITCODE -ne 0) { throw 'Upstream refresh failed.' }
$entry = Join-Path $checkout 'skills/taste-skill/SKILL.md'
if (-not (Test-Path -LiteralPath $entry)) { throw 'Upstream layout changed. Review the wrapper path.' }
Write-Output 'Taste design instructions are ready at:'
Write-Output $entry
git -C $checkout rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'Unable to read the upstream revision.' }
