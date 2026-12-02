[CmdletBinding()]
param(
    [ValidatePattern('^v\d+\.\d+\.\d+$')][string]$UpstreamTag = 'v0.13.886',
    [ValidateRange(1, 65535)][int]$Revision = 1,
    [ValidateSet('zip', 'dir')][string]$Target = 'zip'
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$repo = Split-Path -Parent $PSScriptRoot
function Invoke-Checked([string]$Command, [string[]]$Arguments) {
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command failed ($LASTEXITCODE): $Arguments" }
}
Push-Location -LiteralPath $repo
$oldVersion = $env:PRESENTER_VERSION
$oldOutput = $env:PRESENTER_OUTPUT
$oldSigning = $env:CSC_IDENTITY_AUTO_DISCOVERY
try {
    if (!(Test-Path -LiteralPath 'node_modules/.bin/electron-builder.cmd')) {
        throw 'Dependencies missing. Run npm ci in the repository first.'
    }
    $customSha = (& git rev-parse HEAD).Trim()
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read custom commit' }
    $upstreamSha = (& git rev-parse --verify "$UpstreamTag^{commit}").Trim()
    if ($LASTEXITCODE -ne 0) { throw "Missing upstream tag: $UpstreamTag" }
    $dirty = [bool](& git status --porcelain)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect worktree' }
    if ($dirty) { throw 'Clean worktree required for a versioned build. Commit or preserve changes first.' }
    $version = "$($UpstreamTag.Substring(1))-presenter.$Revision"
    $output = Join-Path $repo "release/presenter/$version-$(Get-Date -Format 'yyyyMMdd-HHmmss-fff')"
    if (Test-Path -LiteralPath $output) { throw "Output already exists: $output" }
    New-Item -ItemType Directory -Path $output | Out-Null
    $checks = [ordered]@{}
    try {
        & (Join-Path $PSScriptRoot 'test-presenter-preflight.ps1')
        $checks['update:preflight'] = 'passed'
        foreach ($workspace in @('@genoffice/pptx-engine', '@genoffice/pptx-ops', '@genoffice/slides')) {
            foreach ($check in @('test', 'typecheck')) {
                $checkArguments = @('run', $check, '-w', $workspace)
                if ($check -eq 'test') { $checkArguments += @('--', '--maxWorkers=2') }
                Invoke-Checked 'npm.cmd' $checkArguments
                $checks["${workspace}:$check"] = 'passed'
            }
        }
        Invoke-Checked 'npm.cmd' @('run', 'build', '-w', '@genoffice/slides')
        $checks['slides:build'] = 'passed'
        Invoke-Checked 'node' @('scripts/check-presenter-runtime.cjs')
        $checks['runtime:bundles'] = 'passed'
        Invoke-Checked 'npm.cmd' @('run', 'notices')
        $checks['notices'] = 'passed'
        $endingSha = (& git rev-parse HEAD).Trim()
        $endingStatus = @(& git status --porcelain)
        if ($LASTEXITCODE -ne 0 -or $endingSha -ne $customSha -or $endingStatus.Count -gt 0) {
            throw 'Source changed during build. Commit the final source and create a fresh build.'
        }
        $env:PRESENTER_VERSION = $version
        $env:PRESENTER_OUTPUT = $output
        $env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
        Push-Location -LiteralPath (Join-Path $repo 'apps/slides')
        try {
            $builder = Join-Path $repo 'node_modules/.bin/electron-builder.cmd'
            $arguments = @('--config', 'electron-builder.presenter.cjs', '--win', '--x64', '--publish', 'never')
            if ($Target -eq 'dir') { $arguments += '--dir' }
            Invoke-Checked $builder $arguments
        } finally { Pop-Location }
        $checks['package'] = 'passed'
        $artifacts = @(Get-ChildItem -LiteralPath $output -Recurse -File | ForEach-Object {
            [ordered]@{
                path = $_.FullName.Substring($output.Length + 1).Replace('\', '/')
                sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash
                bytes = $_.Length
            }
        })
        if (!(Test-Path -LiteralPath (Join-Path $output 'win-unpacked/GenOfficePresenter.exe'))) {
            throw 'Packager did not produce the expected independent executable'
        }
        foreach ($notice in @('LICENSE.genoffice.txt', 'NOTICE.genoffice.txt', 'THIRD-PARTY-NOTICES.txt')) {
            if (!(Test-Path -LiteralPath (Join-Path $output "win-unpacked/resources/$notice"))) {
                throw "Packaged license resource missing: $notice"
            }
        }
        if (Test-Path -LiteralPath (Join-Path $output 'win-unpacked/resources/app-update.yml')) {
            throw 'Unexpected upstream auto-update configuration in custom package'
        }
        [ordered]@{
            version = $version; upstreamTag = $UpstreamTag; upstreamSha = $upstreamSha
            customSha = $customSha; dirtyWorktree = $dirty; createdAt = (Get-Date).ToString('o')
            checks = $checks; artifacts = $artifacts; installed = $false
            visibleUiVerified = $false; externalDisplayVerified = $false
        } | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $output 'manifest.json') -Encoding UTF8
        Write-Output "Verified build: $output"
    } catch {
        [ordered]@{ failedAt = (Get-Date).ToString('o'); error = $_.Exception.Message; checks = $checks } |
            ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $output 'FAILED.json') -Encoding UTF8
        throw
    }
} finally {
    $env:PRESENTER_VERSION = $oldVersion
    $env:PRESENTER_OUTPUT = $oldOutput
    $env:CSC_IDENTITY_AUTO_DISCOVERY = $oldSigning
    Pop-Location
}
