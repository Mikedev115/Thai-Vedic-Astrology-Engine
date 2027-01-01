# Checks, tests and builds the signed Android APK: app\build\bin\Astro-<version>-android.apk
#
#   powershell -ExecutionPolicy Bypass -File app\build-android.ps1
#
# Needs Go, Node.js, npm, Java 21 (with keytool) and the Android SDK in app\build\android-sdk
# (platforms\android-37.0, build-tools\36.0.0, platform-tools). The Capacitor CLI wants
# Node 24: when the node on PATH is older, app\build\node24\node.exe is used and fetched
# there on first run. Gradle runs through the wrapper of app\frontend\android, with its
# home in app\build\gradle-home, so nothing is written to the user profile.
#   -SkipE2E   leaves out the end-to-end test of the Android page
param([switch]$SkipE2E)

$ErrorActionPreference = 'Stop'
$app = $PSScriptRoot
$ui = Join-Path $app 'frontend'
$android = Join-Path $ui 'android'
$sdk = Join-Path $app 'build\android-sdk'
$gradleHome = Join-Path $app 'build\gradle-home'
$bin = Join-Path $app 'build\bin'
$node24 = Join-Path $app 'build\node24'
$nodeVersion = '24.18.0'
$nodeZip = "node-v$nodeVersion-win-x64.zip"
$nodeSha = '0ae68406b42d7725661da979b1403ec9926da205c6770827f33aac9d8f26e821'

function Step([string]$Name, [string]$Folder, [scriptblock]$Command) {
    Write-Host "`n== $Name" -ForegroundColor Cyan
    Push-Location $Folder
    try {
        & $Command
        if ($LASTEXITCODE -ne 0) { throw "$Name failed (exit code $LASTEXITCODE)" }
    }
    finally { Pop-Location }
}

# The Capacitor CLI stops at once on Node older than 24 (the engines of @capacitor/cli).
function Get-CapNode {
    $exe = Join-Path $node24 'node.exe'
    if (Test-Path $exe) { return $exe }
    $onPath = ((& node --version) -replace '^v', '').Trim()
    if ([version]$onPath -ge [version]'24.0.0') { return 'node' }
    Write-Host "Node $onPath is older than 24; fetching Node $nodeVersion to $node24" -ForegroundColor Yellow
    $zip = Join-Path $app 'build\node24.zip'
    Invoke-WebRequest -Uri "https://nodejs.org/dist/v$nodeVersion/$nodeZip" -OutFile $zip -UseBasicParsing
    $hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
    if ($hash -ne $nodeSha) {
        Remove-Item -Force $zip
        throw "Node $nodeVersion download has the wrong SHA-256: $hash"
    }
    $tmp = Join-Path $app 'build\node24-tmp'
    if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
    Expand-Archive -Path $zip -DestinationPath $tmp -Force
    $inner = Get-ChildItem $tmp -Directory | Select-Object -First 1
    if (Test-Path $node24) { Remove-Item -Recurse -Force $node24 }
    Move-Item -Path $inner.FullName -Destination $node24
    Remove-Item -Recurse -Force $tmp
    Remove-Item -Force $zip
    if (-not (Test-Path $exe)) { throw "Node was not unpacked to $exe" }
    return $exe
}

foreach ($tool in 'go', 'node', 'npm', 'java', 'keytool') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool was not found in PATH" }
}
foreach ($part in 'platforms\android-37.0', 'build-tools\36.0.0', 'platform-tools') {
    if (-not (Test-Path (Join-Path $sdk $part))) { throw "Android SDK: $part is missing from $sdk. Install it with the SDK manager: sdkmanager `"platforms/android-37.0`" `"build-tools/36.0.0`" `"platform-tools`"" }
}
if (-not (Test-Path (Join-Path $android 'gradlew.bat'))) { throw "The Capacitor Android project is missing: $android" }

# Everything Gradle and the SDK tools write stays inside the project.
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:GRADLE_USER_HOME = $gradleHome
New-Item -ItemType Directory -Force -Path $gradleHome, $bin | Out-Null
$capNode = Get-CapNode
Write-Host "Node for Capacitor CLI: $capNode"

# The version comes from the one place it is kept, wails.json.
$version = (Get-Content (Join-Path $app 'wails.json') -Raw | ConvertFrom-Json).info.productVersion
if ($version -notmatch '^(\d+)\.(\d+)\.(\d+)$') { throw "wails.json productVersion '$version' is not major.minor.patch" }
$code = [int]$Matches[1] * 10000 + [int]$Matches[2] * 100 + [int]$Matches[3]
$gradle = Join-Path $android 'app\build.gradle'
$text = Get-Content $gradle -Raw
$new = [regex]::Replace($text, 'versionName\s+"[^"]*"', "versionName `"$version`"")
$new = [regex]::Replace($new, 'versionCode\s+\d+', "versionCode $code")
# No BOM: Gradle reads build.gradle as UTF-8 and stops on a byte order mark.
if ($new -ne $text) { [System.IO.File]::WriteAllText($gradle, $new, (New-Object System.Text.UTF8Encoding($false))) }
Write-Host "Version $version (versionCode $code)"

# The release key is made once and kept out of git; a second run leaves it alone.
$keyProps = Join-Path $android 'keystore.properties'
$keyFile = Join-Path $android 'astro-release.jks'
if (-not (Test-Path $keyProps)) {
    Write-Host "`n== signing key" -ForegroundColor Cyan
    if (Test-Path $keyFile) { Remove-Item -Force $keyFile }
    $bytes = New-Object byte[] 24
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $secret = ([Convert]::ToBase64String($bytes)).Replace('+', 'a').Replace('/', 'b').Replace('=', '')
    & keytool -genkeypair -keystore $keyFile -alias astro -keyalg RSA -keysize 2048 -validity 10000 -storepass $secret -keypass $secret -dname 'CN=Astro, O=Aetox, C=TH' -noprompt
    if ($LASTEXITCODE -ne 0) { throw "keytool failed (exit code $LASTEXITCODE)" }
    [System.IO.File]::WriteAllLines($keyProps, [string[]]@(
        'storeFile=astro-release.jks'
        "storePassword=$secret"
        'keyAlias=astro'
        "keyPassword=$secret"
    ), (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "Keystore $keyFile, its passwords in $keyProps (neither is in git)"
}
elseif (-not (Test-Path $keyFile)) {
    throw "$keyProps names astro-release.jks, but $keyFile is not there"
}

Step 'go vet' $app { go vet ./... }
Step 'Go tests' $app { go test ./... }
Step 'npm ci' $ui { npm ci }
Step 'svelte-check' $ui { npm run check }
Step 'UI tests' $ui { npm test }
Step 'wasm core' $app { powershell -ExecutionPolicy Bypass -File (Join-Path $app 'build-wasm.ps1') }
Step 'Android page' $ui { npm run build:mobile }
if (-not $SkipE2E) { Step 'End-to-end test, phone' $ui { npm run e2e:mobile } }
Step 'capacitor sync' $ui { & $capNode 'node_modules\@capacitor\cli\bin\capacitor' sync android }
Step 'Gradle assembleRelease' $android { .\gradlew.bat assembleRelease --no-daemon }

$built = Join-Path $android 'app\build\outputs\apk\release\app-release.apk'
if (-not (Test-Path $built)) { throw "The build made no $built" }
$apk = Join-Path $bin "Astro-$version-android.apk"
Copy-Item -Force $built $apk

$file = Get-Item $apk
Write-Host "`nDone" -ForegroundColor Green
Write-Host "File     $($file.FullName)"
Write-Host "Version  $version ($code)"
Write-Host ('Size     {0:N0} bytes ({1:N1} MB)' -f $file.Length, ($file.Length / 1MB))
Write-Host "SHA-256  $((Get-FileHash $file -Algorithm SHA256).Hash.ToLower())"

# What the APK says about itself, and that its signature stands.
$tools = Join-Path $sdk 'build-tools\36.0.0'
$badging = & (Join-Path $tools 'aapt2.exe') dump badging $apk
if ($LASTEXITCODE -ne 0) { throw "aapt2 dump badging failed (exit code $LASTEXITCODE)" }
Write-Host "`nPackage"
$badging | Where-Object { $_ -match '^(package:|minSdkVersion:|targetSdkVersion:|application-label:)' } | ForEach-Object { Write-Host "  $_" }
$signature = & (Join-Path $tools 'apksigner.bat') verify --verbose --print-certs $apk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed (exit code $LASTEXITCODE)" }
Write-Host "`nSignature"
$signature | Where-Object { $_ -match '^Verifies|^Verified using|^Signer #1 certificate DN|^Signer #1 certificate SHA-256' } | ForEach-Object { Write-Host "  $_" }
