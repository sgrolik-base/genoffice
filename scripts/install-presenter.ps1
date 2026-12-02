[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$BuildDirectory,
    [switch]$Launch
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$build = (Resolve-Path -LiteralPath $BuildDirectory).Path
if (Test-Path -LiteralPath (Join-Path $build 'FAILED.json')) { throw 'Refusing a failed build' }
$manifest = Get-Content -LiteralPath (Join-Path $build 'manifest.json') -Raw | ConvertFrom-Json
if ($manifest.version -notmatch '^\d+\.\d+\.\d+-presenter\.\d+$') { throw 'Unexpected custom build version' }
if ($manifest.checks.package -ne 'passed') { throw 'Build has not passed packaging checks' }
if (@($manifest.artifacts).Count -eq 0) { throw 'Build manifest contains no artifact hashes' }
foreach ($artifact in $manifest.artifacts) {
    $path = [IO.Path]::GetFullPath((Join-Path $build $artifact.path))
    if (!$path.StartsWith($build + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Artifact path is outside the build directory'
    }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $artifact.sha256) {
        throw "Artifact hash mismatch: $($artifact.path)"
    }
}
$source = Join-Path $build 'win-unpacked'
if (!(Test-Path -LiteralPath (Join-Path $source 'GenOfficePresenter.exe'))) { throw 'Unpacked application missing' }
# Explicit user path also works if a caller accidentally runs under an admin account.
$installRoot = 'C:\Users\s.grolik\AppData\Local\Programs\GenOfficePresenter'
$destination = Join-Path $installRoot "$($manifest.version)-$(Get-Date -Format 'yyyyMMdd-HHmmss-fff')"
if (Test-Path -LiteralPath $destination) { throw 'Installation directory already exists' }
New-Item -ItemType Directory -Path $installRoot -Force | Out-Null
Copy-Item -LiteralPath $source -Destination $destination -Recurse
$exe = Join-Path $destination 'GenOfficePresenter.exe'
$shortcuts = 'C:\Users\s.grolik\AppData\Roaming\Microsoft\Windows\Start Menu\Programs'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut((Join-Path $shortcuts 'GenOffice Presenter.lnk'))
$shortcut.TargetPath = $exe
$shortcut.WorkingDirectory = $destination
$shortcut.Description = 'Custom GenOffice Presenter; independent from the official suite'
$shortcut.Save()
[ordered]@{
    installedAt = (Get-Date).ToString('o'); destination = $destination
    sourceBuild = $build; manifestSha256 = (Get-FileHash -LiteralPath (Join-Path $build 'manifest.json')).Hash
    visibleUiVerified = $false
} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $destination 'presenter-install.json') -Encoding UTF8
Write-Output "Installed separate custom app: $exe"
if ($Launch) {
    $startInfo = New-Object System.Diagnostics.ProcessStartInfo
    $startInfo.FileName = $exe
    $startInfo.WorkingDirectory = $destination
    $startInfo.UseShellExecute = $false
    foreach ($key in @($startInfo.EnvironmentVariables.Keys)) {
        if ($key -match '^CLAUDE_CODE' -or $key -in @('ELECTRON_RUN_AS_NODE', 'GENOFFICE_USER_DATA')) {
            $startInfo.EnvironmentVariables.Remove($key)
        }
    }
    $process = [Diagnostics.Process]::Start($startInfo)
    Write-Output "Started PID $($process.Id). Visible UI still requires verification."
}
