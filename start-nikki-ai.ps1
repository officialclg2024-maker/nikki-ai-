$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Port = 8080
$BundledPython = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"

if (Test-Path $BundledPython) {
  $Python = $BundledPython
} else {
  $Python = "python"
}

Start-Process -FilePath $Python -ArgumentList @("-m", "http.server", $Port, "--bind", "127.0.0.1", "--directory", $Root) -WindowStyle Hidden
Start-Sleep -Seconds 1
Start-Process -FilePath "http://127.0.0.1:$Port/index.html"
