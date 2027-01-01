# Builds the WebAssembly calculation core: app\build\bin\wasm\astro.wasm, with
# wasm_exec.js of the same Go version beside it.
#
#   powershell -ExecutionPolicy Bypass -File app\build-wasm.ps1
$ErrorActionPreference = 'Stop'
$app = $PSScriptRoot
$out = Join-Path $app 'build\bin\wasm'
$wasm = Join-Path $out 'astro.wasm'
$exec = Join-Path $out 'wasm_exec.js'

New-Item -ItemType Directory -Force -Path $out | Out-Null

Push-Location $app
try {
    $env:GOOS = 'js'
    $env:GOARCH = 'wasm'
    go build -trimpath -ldflags '-s -w' -o build\bin\wasm\astro.wasm ./wasm
    if ($LASTEXITCODE -ne 0) { throw "go build failed (exit code $LASTEXITCODE)" }
    $goroot = (& go env GOROOT).Trim()
    $source = Join-Path $goroot 'lib\wasm\wasm_exec.js'
    if (-not (Test-Path $source)) { throw "wasm_exec.js was not found at $source" }
    Copy-Item -Force $source $exec
}
finally {
    Pop-Location
    Remove-Item Env:GOOS -ErrorAction SilentlyContinue
    Remove-Item Env:GOARCH -ErrorAction SilentlyContinue
}

foreach ($file in @($wasm, $exec)) {
    $info = Get-Item $file
    Write-Host "File     $($info.FullName)"
    Write-Host ('Size     {0:N0} bytes ({1:N1} KB)' -f $info.Length, ($info.Length / 1KB))
    Write-Host "SHA-256  $((Get-FileHash $info -Algorithm SHA256).Hash.ToLower())"
}
