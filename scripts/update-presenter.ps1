[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Tag,
    [ValidateRange(1, 65535)][int]$Revision = 1
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
# Validate before Git, network access, branches or files can be changed.
if ($Tag -notmatch '^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$') {
    throw 'Tag must be an explicit stable tag such as v0.13.886'
}
function Invoke-Git([string[]]$Arguments) {
    & git @Arguments
    if ($LASTEXITCODE -ne 0) { throw "git failed ($LASTEXITCODE): $Arguments. Current branch retained; inspect git status." }
}
$repo = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $repo
try {
    $status = @(& git status --porcelain)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect worktree' }
    if ($status.Count -gt 0) { throw 'Clean worktree required. Commit or preserve your changes before updating.' }
    $branch = (& git branch --show-current).Trim()
    if ($LASTEXITCODE -ne 0 -or $branch -notmatch '^custom/') {
        throw 'Run this command from the current custom/* branch, not a detached checkout.'
    }
    $upstream = (& git remote get-url upstream).Trim()
    if ($LASTEXITCODE -ne 0 -or $upstream -ne 'https://github.com/genspark-ai/genoffice.git') {
        throw 'upstream must be the public https://github.com/genspark-ai/genoffice.git repository'
    }
    $shallow = (& git rev-parse --is-shallow-repository).Trim()
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect repository depth' }
    if ($shallow -eq 'true') { Invoke-Git @('fetch', '--unshallow', 'upstream') }
    Invoke-Git @('fetch', 'upstream', "refs/tags/${Tag}:refs/tags/${Tag}")
    Invoke-Git @('rev-parse', '--verify', "$Tag^{commit}")
    $upgrade = "custom/upgrade-$Tag-$(Get-Date -Format 'yyyyMMdd-HHmmss-fff')"
    Invoke-Git @('switch', '-c', $upgrade)
    Write-Output "Original branch preserved: $branch. Upgrade branch: $upgrade"
    Invoke-Git @('merge', '--no-edit', $Tag)
    & (Join-Path $PSScriptRoot 'build-presenter.ps1') -UpstreamTag $Tag -Revision $Revision
    Write-Output 'Build finished. Installation is a separate explicit command; previous builds remain available.'
} finally { Pop-Location }
