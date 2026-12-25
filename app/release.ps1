# Publishes a new version on GitHub, where every installed Astro finds it.
#
#   powershell -ExecutionPolicy Bypass -File app\release.ps1 -DryRun
#   powershell -ExecutionPolicy Bypass -File app\release.ps1
#
# Before it: raise productVersion in app\wails.json, write what is new in
# docs\releases\VERSION.txt, and commit both. docs/updating.md has the steps.
# Needs what build.ps1 needs, and the GitHub CLI (gh), signed in.
#   -DryRun   only checks; it builds, pushes and publishes nothing
param([switch]$DryRun)

$ErrorActionPreference = 'Stop'
$app = $PSScriptRoot
$root = Split-Path $app -Parent

function Say([string]$Text) { Write-Host "`n== $Text" -ForegroundColor Cyan }
# Runs a program in the repository and stops when it fails.
function Run([string]$Program, [string[]]$Arguments) {
    Push-Location $root
    try {
        & $Program @Arguments
        if ($LASTEXITCODE -ne 0) { throw "$Program $($Arguments[0]) failed (exit code $LASTEXITCODE)" }
    }
    finally { Pop-Location }
}

Say 'Checks'
foreach ($tool in 'git', 'gh') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool was not found in PATH" }
}
$version = (Get-Content (Join-Path $app 'wails.json') -Raw -Encoding UTF8 | ConvertFrom-Json).info.productVersion
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw "productVersion in wails.json is '$version', not three numbers" }
$tag = "v$version"
$notes = Join-Path $root "docs\releases\$version.txt"
if (-not (Test-Path $notes) -or -not (Get-Content $notes -Raw)) { throw "Write what is new in $notes" }

# The place where the program itself looks for new versions.
$source = Get-Content (Join-Path $app 'internal\update\release.go') -Raw -Encoding UTF8
$repo = [regex]::Match($source, 'repo = "([^"]+)"').Groups[1].Value
if (-not $repo) { throw 'No repo was found in internal\update\release.go' }
$permission = Run gh @('repo', 'view', $repo, '--json', 'viewerPermission', '--jq', '.viewerPermission')
if ($permission -notin 'ADMIN', 'MAINTAIN', 'WRITE') { throw "gh may not publish in $repo (permission: $permission)" }

$branch = Run git @('rev-parse', '--abbrev-ref', 'HEAD')
if ($branch -eq 'HEAD') { throw 'Check out a branch first' }
if (Run git @('status', '--porcelain')) { throw 'Commit or put away the changes first: the release is built from a commit' }
$commit = Run git @('rev-parse', 'HEAD')
Run git @('fetch', '--quiet', 'origin')
if (Run git @('ls-remote', '--heads', 'origin', $branch)) {
    $behind = Run git @('rev-list', '--count', "HEAD..origin/$branch")
    if ($behind -ne '0') { throw "$branch is $behind commits behind GitHub. Pull first" }
}
if (Run git @('ls-remote', '--tags', 'origin', $tag)) { throw "$tag is on GitHub already. Raise productVersion in app\wails.json" }
$latest = Run gh @('api', "repos/$repo/releases/latest", '--jq', '.tag_name')
if ([version]$version -le [version]$latest.TrimStart('v')) { throw "$tag is not newer than $latest" }

Write-Host "Release  $latest -> $tag"
Write-Host "Place    $repo"
Write-Host "Commit   $($commit.Substring(0, 7)) on $branch"
Write-Host "Notes    $notes"

# No quotes in what gh gets: Windows PowerShell takes them away.
function Find-Draft {
    foreach ($line in Run gh @('api', "repos/$repo/releases?per_page=50", '--jq', '.[] | [.id, .draft, .tag_name] | @tsv')) {
        $id, $draft, $name = $line -split "`t"
        if ($draft -eq 'true' -and $name -eq $tag) { return $id }
    }
}
function Get-Sum([string]$Path) { 'sha256:' + (Get-FileHash $Path -Algorithm SHA256).Hash.ToLower() }
# What the two files were made from, and what they are. After a failure later on
# they are used again, as long as neither has changed.
function Get-Stamp {
    $source = Run git @('ls-tree', '-r', 'HEAD', 'app') | Where-Object { $_ -notlike '*app/release.ps1' }
    (@($source) + @($paths | ForEach-Object { Get-Sum $_ })) -join "`n"
}
$paths = 'AetoxAstro.exe', 'astro.exe' | ForEach-Object { Join-Path $app "build\bin\$_" }
$stamp = Join-Path $app 'build\bin\release.stamp'
$ready = -not ($paths + $stamp | Where-Object { -not (Test-Path $_) }) -and
    ([IO.File]::ReadAllText($stamp) -eq (Get-Stamp))
$id = Find-Draft

Write-Host "Build    $(if ($ready) { 'done already' } else { 'needed' })"
Write-Host "Draft    $(if ($id) { "$id, will be used again" } else { 'none' })"
if ($DryRun) {
    Write-Host "`nReady. Nothing was built, pushed or published." -ForegroundColor Green
    return
}

# Tests everything, and stops when anything fails.
if (-not $ready) {
    & (Join-Path $app 'build.ps1')
    [IO.File]::WriteAllText($stamp, (Get-Stamp))
}
if (Run git @('status', '--porcelain')) { throw 'The build changed files of the repository' }
$files = $paths | ForEach-Object { Get-Item $_ }
$built = $files[0].VersionInfo.FileVersionRaw.ToString(3)
if ($built -ne $version) { throw "AetoxAstro.exe says $built, not $version" }

Say 'Push'
Run git @('push', 'origin', "HEAD:refs/heads/$branch")

# As a draft nobody sees it, until both files have arrived whole. A draft that an
# earlier try has left is used again.
Say 'Upload'
if ($id) {
    Run gh @('release', 'edit', $tag, '--repo', $repo, '--target', $commit, '--title', "Astro $version", '--notes-file', $notes)
    Run gh @('release', 'upload', $tag, $files[0].FullName, $files[1].FullName, '--repo', $repo, '--clobber')
}
else {
    Run gh @('release', 'create', $tag, $files[0].FullName, $files[1].FullName, '--repo', $repo, '--draft', '--target', $commit, '--title', "Astro $version", '--notes-file', $notes)
    $id = Find-Draft
    if (-not $id) { throw "The draft of $tag was not found on GitHub" }
}
$there = @(Run gh @('api', "repos/$repo/releases/$id", '--jq', '.assets[] | [.name, .digest] | @tsv'))
foreach ($file in $files) {
    $sum = Get-Sum $file.FullName
    if ($there -notcontains "$($file.Name)`t$sum") { throw "$($file.Name) on GitHub is not the file built here ($sum). The release is still a draft" }
    Write-Host "$($file.Name)  $sum"
}

Say 'Publish'
Run gh @('release', 'edit', $tag, '--repo', $repo, '--draft=false', '--latest')
# What the programs of the users see.
for ($try = 1; ; $try++) {
    $latest = Run gh @('api', "repos/$repo/releases/latest", '--jq', '.tag_name')
    if ($latest -eq $tag) { break }
    if ($try -eq 10) { throw "$tag is published, but GitHub still gives $latest as the latest release" }
    Start-Sleep -Seconds 3
}
Run git @('fetch', '--quiet', 'origin', 'tag', $tag)
Write-Host "`nPublished https://github.com/$repo/releases/tag/$tag" -ForegroundColor Green
