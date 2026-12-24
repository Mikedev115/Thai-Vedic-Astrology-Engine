# Updating the program

The program finds new versions among the releases of `github.com/Mikedev115/Thai-Vedic-Astrology-Engine`. The code is in `app/internal/update` and `app/updating.go`.

## Release a new version

1. Raise `productVersion` in `app/wails.json`, for example to `2.1.0`. This is the only place with the version.
2. Run `powershell -ExecutionPolicy Bypass -File app\build.ps1`. It tests and builds `AetoxAstro.exe` and the command line program `astro.exe` in `app/build/bin`, and shows their versions and SHA-256.
3. Make a release on GitHub with the tag `v2.1.0`: a small `v` and exactly three numbers, the same as in step 1.
4. Upload `AetoxAstro.exe` and `astro.exe` under exactly these names. Write in the notes what is new, as plain text, because the program shows them as they are.
5. Publish it as the latest release, not as a draft or a pre-release.

GitHub works out the SHA-256 of the file itself. A release without `AetoxAstro.exe` or without its SHA-256 is announced too, but the program then only offers the download page. A tag of another form is ignored.

If the tag is newer than `productVersion` in the uploaded file, the program will offer the same update again and again. Check step 1.

## What the program does

1. **Check.** A few seconds after the start it asks `api.github.com` for the latest release, at most once in 24 hours, and shows a sign in the header when there is a newer one. `update.json` keeps the time and the version found. The button with the version beside the name opens the page about the program, which checks at any time. The request says `AetoxAstro/VERSION` and nothing about the user.
2. **Download**, only after the user presses อัปเดต. Only HTTPS, and only from `github.com` and `*.githubusercontent.com`, redirects included. The file goes to `.aetox-update-*.tmp` in the folder of the program. Its size and SHA-256 must be those of the release. After an error or a cancel it is deleted.
3. **Install.** The size and SHA-256 are checked once more. The running program is renamed to `NAME.exe.old` and the new file gets its name, whatever the user has called it. If that fails, the old name is given back.
4. **Restart.** The new version starts with `--after-update=PID` and waits until the old one has closed. If it cannot start, or ends at once, the old version is put back. When its page has loaded, it deletes the `.old` file and unfinished downloads.

`astro update` goes the same way for `astro.exe`, but only when it is called. It keeps its note in `update-cli.json`, and tries the new version with `astro version` instead of restarting. Each program replaces only itself.

When the folder cannot be written, as in Program Files, the program says so before it downloads anything and offers the download page. It never asks for administrator rights. An update does not touch the charts or the settings.

Every later version must understand `--after-update=PID`, because the version before it starts it that way.

If the new version ever fails to open: delete it and remove `.old` from the name of the other file.

## What this does not protect against

The checksum comes from the same place as the file. It finds damaged downloads, but it does not help when somebody else can publish releases in the GitHub account. Use two-factor sign-in there. The program is not signed, so Windows may warn when it is downloaded with a browser.

If the GitHub account or the repository is renamed, change `repo` in `app/internal/update/release.go`. Installed versions follow the redirect of GitHub only while nobody else takes the old name.

## Test against a server of your own

The server must use HTTPS. Its address, the allowed hosts and its certificate can only be set while building, never by an argument, an environment variable or a setting:

```
go build -tags desktop,production -ldflags "-H windowsgui
  -X aetoxastro/internal/update.apiBase=https://127.0.0.1:8443
  -X aetoxastro/internal/update.fileHosts=127.0.0.1:8443
  -X aetoxastro/internal/update.testCert=BASE64_OF_THE_DER_CERTIFICATE"
```

Set `APPDATA` to an empty folder first, or the test uses the real charts.
