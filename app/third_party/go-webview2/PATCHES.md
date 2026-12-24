# Changes to go-webview2 v1.0.22

Copied from github.com/wailsapp/go-webview2 v1.0.22 (MIT, see LICENSE). `go.mod` of the app points here with a `replace` line.

**Problem.** `Chromium.errorCallback` calls `os.Exit(1)` for every error. While a save dialog is open the main window is disabled, `MoveFocus` then fails with "The parameter is incorrect", and the whole app closed without a message in the middle of an export.

**Change**, all in `pkg/edge/chromium.go` and marked `AETOX PATCH`: after the first page has loaded, an error is reported and the app goes on. Errors during start still end the program. `WebResourceRequested` no longer calls `log.Fatal`.

**Problem 2.** When the environment cannot be made, for example because the data folder is a file or not writable, `Embed` waits for ever. The app then hangs without a window. Other errors during start end the program without a message.

**Change 2.** Two variables, `BeforeEmbed` and `StartFailed`, tell the app that WebView2 is about to start and that it could not. A failed environment is now reported like every other error of the start. `app/start_windows.go` does the rest: the time limit, the second try and the message.

**Test 2.** `app/start_windows_test.go`. By hand: put a file named `WebView` into the data folder and start the app; it opens with `WebView-2`.

**Test.** `app/tests/focus.ps1` sends focus messages to a disabled, minimised and hidden window. Without the patch the app ends at the second step.

**Addition 3.** `pkg/edge/zoom.go`: the page sets its zoom with the message `aetox:zoom:1.25`, which `MessageReceived` takes before Wails sees it. Wails can only set the zoom when the window is made. This part stays needed when the two problems above are fixed upstream, unless Wails gets a call for it.

When Wails is updated, check whether upstream has fixed this. If so, only the zoom is left to carry over. If not, copy the version Wails asks for and apply the change again.
