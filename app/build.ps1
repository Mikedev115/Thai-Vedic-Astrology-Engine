# Checks, tests and builds the release: app\build\bin\AetoxAstro.exe and the
# command line program astro.exe beside it
#
#   powershell -ExecutionPolicy Bypass -File app\build.ps1
#
# Needs Go, Node.js and the Wails CLI in the version of go.mod. The PDF tests and
# the end-to-end test use the installed Microsoft Edge.
#   -SkipE2E   leaves out the end-to-end test of the UI
param([switch]$SkipE2E)

$ErrorActionPreference = 'Stop'
$app = $PSScriptRoot
$ui = Join-Path $app 'frontend'
$exe = Join-Path $app 'build\bin\AetoxAstro.exe'
$cli = Join-Path $app 'build\bin\astro.exe'

function Step([string]$Name, [string]$Folder, [scriptblock]$Command) {
    Write-Host "`n== $Name" -ForegroundColor Cyan
    Push-Location $Folder
    try {
        & $Command
        if ($LASTEXITCODE -ne 0) { throw "$Name failed (exit code $LASTEXITCODE)" }
    }
    finally { Pop-Location }
}

foreach ($tool in 'go', 'node', 'npm', 'wails') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool was not found in PATH" }
}

# Another version of the CLI would build with another version of the library.
$wanted = [regex]::Match((Get-Content (Join-Path $app 'go.mod') -Raw), 'wailsapp/wails/v2 (v\S+)').Groups[1].Value
$found = [regex]::Match((& wails version | Out-String), 'v\d+\.\d+\.\d+').Value
if ($found -ne $wanted) {
    throw "Wails CLI is '$found', go.mod wants $wanted. Run: go install github.com/wailsapp/wails/v2/cmd/wails@$wanted"
}

$running = Get-Process AetoxAstro -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }
if ($running) { throw "Close the program first: $exe is running" }

Step 'npm ci' $ui { npm ci }
Step 'svelte-check' $ui { npm run check }
Step 'UI tests' $ui { npm test }
# Before the Go steps: main.go embeds frontend\dist.
Step 'UI build' $ui { npm run build }
Step 'go vet' $app { go vet ./... }
Step 'go vet, command line' $app { go vet -tags cli . }
Step 'Go tests' $app { go test ./... }
if (-not $SkipE2E) { Step 'End-to-end test' $ui { npm run e2e } }

# An exe of an earlier build must not pass for the new one.
if (Test-Path $exe) { Remove-Item $exe }
# -trimpath keeps the folder names of this computer out of the program.
# -s: the UI is built. -m and -nosyncgomod: go.mod stays as it is.
Step 'Wails build' $app { wails build -trimpath -s -m -nosyncgomod }
if (-not (Test-Path $exe)) { throw "The build made no $exe" }

if (Test-Path $cli) { Remove-Item $cli }
Step 'Command line build' $app { go build -tags cli -trimpath -ldflags '-s -w' -o $cli . }

Write-Host "`nDone" -ForegroundColor Green
# Only the program with the window has its version in the file.
foreach ($made in @($exe, (Get-Item $exe).VersionInfo.FileVersionRaw), @($cli, (& $cli version))) {
    $file = Get-Item $made[0]
    Write-Host "File     $($file.FullName)"
    Write-Host "Version  $($made[1])"
    Write-Host ('Size     {0:N0} bytes ({1:N1} MB)' -f $file.Length, ($file.Length / 1MB))
    Write-Host "SHA-256  $((Get-FileHash $file -Algorithm SHA256).Hash.ToLower())"
}
