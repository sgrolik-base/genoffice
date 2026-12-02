$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
foreach ($name in @('build-presenter.ps1', 'update-presenter.ps1', 'install-presenter.ps1')) {
    $tokens = $null
    $errors = $null
    [void][Management.Automation.Language.Parser]::ParseFile((Join-Path $PSScriptRoot $name), [ref]$tokens, [ref]$errors)
    if ($errors.Count -gt 0) { throw "PowerShell syntax errors in ${name}: $errors" }
}
$testRoot = Join-Path ([IO.Path]::GetTempPath()) "presenter-preflight-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Path (Join-Path $testRoot 'scripts') | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'update-presenter.ps1') -Destination (Join-Path $testRoot 'scripts')
$runner = (Get-Process -Id $PID).Path
try {
    Push-Location -LiteralPath $testRoot
    try {
        & git init --quiet
        if ($LASTEXITCODE -ne 0) { throw 'Test repository setup failed' }
        # This untracked file must stop the update before any remote is required.
        Set-Content -LiteralPath (Join-Path $testRoot 'dirty.txt') -Value 'preserve me'
        foreach ($case in @(
            @{ tag = '--upload-pack=bad'; expected = 'explicit stable tag' },
            @{ tag = 'v1.2.3-beta.1'; expected = 'explicit stable tag' },
            @{ tag = 'v1.2.3'; expected = 'Clean worktree required' }
        )) {
            $result = & $runner -NoProfile -File (Join-Path $testRoot 'scripts/update-presenter.ps1') -Tag $case.tag 2>&1
            if ($LASTEXITCODE -eq 0 -or ($result | Out-String) -notmatch [regex]::Escape($case.expected)) {
                throw "Unexpected preflight result for $($case.tag): $result"
            }
            $refs = & git for-each-ref
            if ($LASTEXITCODE -ne 0 -or $refs) { throw 'Preflight unexpectedly created a Git ref' }
            if (Test-Path -LiteralPath (Join-Path $testRoot '.git/FETCH_HEAD')) { throw 'Preflight unexpectedly fetched' }
            if ((Get-Content -LiteralPath (Join-Path $testRoot 'dirty.txt') -Raw).Trim() -ne 'preserve me') {
                throw 'Preflight modified dirty content'
            }
        }
    } finally { Pop-Location }
    Write-Output 'PASS: PowerShell syntax; malformed/prerelease tag rejection; dirty worktree rejection before network/ref mutation.'
} finally {
    $resolved = [IO.Path]::GetFullPath($testRoot)
    $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
    if (!$resolved.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase) -or
        (Split-Path -Leaf $resolved) -notmatch '^presenter-preflight-[0-9a-f]{32}$') {
        throw 'Refusing cleanup outside the owned temporary test directory'
    }
    Remove-Item -LiteralPath $resolved -Recurse -Force
}
