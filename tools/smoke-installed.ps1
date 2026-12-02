# Packaged smoke gate (G6): silent install, run --smoke and --selftest with fresh user-data folders, uninstall.
# Windows only. Unverified until a CI run proves it.
param([string]$Installer)
$ErrorActionPreference = "Stop"

if (-not $Installer) {
  $found = Get-ChildItem "packages/app/release" -Filter "*Setup*.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $found) { throw "No installer in packages/app/release. Run npm run package first." }
  $Installer = $found.FullName
}

$tmp = [IO.Path]::GetTempPath()
$dir = Join-Path $tmp "streamhub-install"
$p = Start-Process -FilePath $Installer -ArgumentList "/S", "/D=$dir" -Wait -PassThru
if ($p.ExitCode -ne 0) { throw "Installer exit code $($p.ExitCode)" }
$app = Join-Path $dir "StreamHub.exe"

function Invoke-Mode([string]$mode, [string]$data) {
  New-Item -ItemType Directory -Force -Path $data | Out-Null
  $proc = Start-Process -FilePath $app -ArgumentList $mode, "--user-data-dir=$data" -PassThru
  if (-not $proc.WaitForExit(90000)) { $proc.Kill(); throw "$mode did not finish in 90 s" }
  Write-Host "$mode exit code: $($proc.ExitCode)"
  return $proc.ExitCode
}

try {
  if (-not (Test-Path $app)) { throw "StreamHub.exe not found after install" }
  if (-not (Test-Path (Join-Path $dir "resources/icon.ico"))) { throw "icon.ico missing from resources" }

  $smokeData = Join-Path $tmp "streamhub-smoke-data"
  $code = Invoke-Mode "--smoke" $smokeData
  $log = Join-Path $smokeData "streamhub.log"
  if (Test-Path $log) { "--- streamhub.log"; Get-Content $log }
  if ($code -ne 0) { throw "Smoke run failed (exit code $code)" }
  if (-not (Test-Path (Join-Path $smokeData "config.json"))) { throw "config.json was not written" }
  if (-not ((Test-Path $log) -and (Select-String -Path $log -Pattern "SMOKE OK" -Quiet))) { throw "streamhub.log has no SMOKE OK line" }

  $selfData = Join-Path $tmp "streamhub-selftest-data"
  $code = Invoke-Mode "--selftest" $selfData
  $report = Get-ChildItem $selfData -Filter "StreamHub-selfcheck-*.txt" -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $report) { throw "Self-check wrote no report (exit code $code)" }
  Get-Content $report.FullName
  # WARN is fine (the network may be restricted on CI); FAIL is not.
  if ($code -ne 0 -or (Select-String -Path $report.FullName -Pattern "^\[FAIL\]" -Quiet)) { throw "Self-check reported a FAIL" }
}
finally {
  $u = Join-Path $dir "Uninstall StreamHub.exe"
  if (Test-Path $u) { Start-Process -FilePath $u -ArgumentList "/S" -Wait }
}
