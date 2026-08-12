<#
.SYNOPSIS
  Starts the Python sidecar servers (Whisper transcription, Qwen3-TTS,
  Wav2Lip lip-sync) that the Video Dubbing Studio talks to over HTTP.

.DESCRIPTION
  None of these processes are managed by Node or by Windows — each is a
  plain `python server.py` that stops the moment its terminal closes or the
  machine restarts. That's why "No speech-to-text engine is configured" /
  similar errors keep coming back: the *_URL env vars are fine, the process
  behind them just isn't running anymore. This script opens one PowerShell
  window per sidecar (so you can see its logs / Ctrl+C it individually),
  then reports which ones actually came up healthy.

.PARAMETER Only
  Optional list to start a subset, e.g. -Only whisper,qwen3

.EXAMPLE
  scripts\start-sidecars.ps1
  scripts\start-sidecars.ps1 -Only whisper
#>
param(
    [string[]]$Only
)

$root = Split-Path -Parent $PSScriptRoot
$sidecars = @(
    @{ Name = "whisper"; Dir = "server\whisper-server"; Port = 9000; Health = "/health" },
    @{ Name = "qwen3";   Dir = "server\qwen-tts-server"; Port = 9100; Health = "/health" },
    @{ Name = "wav2lip"; Dir = "server\wav2lip-server";  Port = 9200; Health = "/health" }
)

function Test-Health($port, $path) {
    try {
        $res = Invoke-WebRequest -Uri "http://localhost:$port$path" -TimeoutSec 3 -UseBasicParsing -ErrorAction Stop
        return $res.StatusCode -lt 500
    } catch {
        return $false
    }
}

foreach ($s in $sidecars) {
    if ($Only -and ($Only -notcontains $s.Name)) { continue }

    $dir = Join-Path $root $s.Dir
    if (-not (Test-Path $dir)) {
        Write-Host "[$($s.Name)] skipped — $($s.Dir) not found" -ForegroundColor DarkGray
        continue
    }

    if (Test-Health $s.Port $s.Health) {
        Write-Host "[$($s.Name)] already running on port $($s.Port)" -ForegroundColor Green
        continue
    }

    Write-Host "[$($s.Name)] starting from $($s.Dir) ..." -ForegroundColor Cyan
    Start-Process powershell -WorkingDirectory $dir -ArgumentList @(
        "-NoExit", "-Command", "Write-Host 'Starting $($s.Name) server (port $($s.Port))...'; python server.py"
    ) | Out-Null
}

Write-Host ""
Write-Host "Waiting for startup..." -ForegroundColor Cyan
Start-Sleep -Seconds 6

Write-Host ""
Write-Host "Status:" -ForegroundColor Cyan
foreach ($s in $sidecars) {
    if ($Only -and ($Only -notcontains $s.Name)) { continue }
    if (-not (Test-Path (Join-Path $root $s.Dir))) { continue }

    $ok = Test-Health $s.Port $s.Health
    if ($ok) {
        Write-Host ("  {0,-10} http://localhost:{1}  OK" -f $s.Name, $s.Port) -ForegroundColor Green
    } else {
        Write-Host ("  {0,-10} http://localhost:{1}  NOT responding yet — check its window (model loading takes longer the first run; missing deps/checkpoint show up there too)" -f $s.Name, $s.Port) -ForegroundColor Yellow
    }
}
