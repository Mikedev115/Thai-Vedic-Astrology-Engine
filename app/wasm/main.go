//go:build js && wasm

// Command wasm installs globalThis.astro, the bridge the page calls in place of
// the Wails bindings. docs/ui-contract.md describes the methods; the methods
// that need files, the library or updates are not here.
package main

import (
	"context"
	"encoding/json"
	"strings"
	"sync"
	"syscall/js"
	"time"
	_ "time/tzdata"

	"aetoxastro/internal/apicore"
	"aetoxastro/internal/model"
	"aetoxastro/internal/webapi"
)

// msgBadTime is the sentence the desktop service gives for a date it cannot
// read, used when an argument does not parse here.
const msgBadTime = "วันที่หรือเวลาไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง"

// reply is the JSON envelope every call resolves with.
type reply struct {
	OK    bool   `json:"ok"`
	Value any    `json:"value,omitempty"`
	Error string `json:"error,omitempty"`
}

// exportContent is the value of ExportContent: the data is base64 in JSON.
type exportContent struct {
	Name     string `json:"name"`
	MimeType string `json:"mimeType"`
	Data     []byte `json:"data"`
}

// scanWire is model.ScanRequest with the times as the ISO strings the UI sends.
type scanWire struct {
	Natal  model.BirthData `json:"natal"`
	From   string          `json:"from"`
	To     string          `json:"to"`
	Bodies []model.Body    `json:"bodies"`
}

// The js.Func values must stay referenced for the lifetime of the page, or the
// garbage collector releases them while JavaScript still holds them.
var (
	callFunc   js.Func
	cancelFunc js.Func
	onFunc     js.Func
	offFunc    js.Func
	yieldFunc  js.Func
	astroObj   js.Value
)

// scanJob is the one scan that may run at a time, as in the desktop app.
var scanJob struct {
	mu     sync.Mutex
	cancel context.CancelFunc
}

// listeners holds the functions registered with astro.on, by event name.
var listeners struct {
	mu sync.Mutex
	m  map[string][]js.Value
}

// yieldState lets a long calculation block until the JS event loop has given a
// setTimeout callback its turn, so timers and clicks can run in between.
var yieldState struct {
	mu   sync.Mutex
	done chan struct{}
}

func main() {
	astroObj = js.Global().Get("Object").New()
	callFunc = js.FuncOf(astroCall)
	cancelFunc = js.FuncOf(astroCancel)
	onFunc = js.FuncOf(astroOn)
	offFunc = js.FuncOf(astroOff)
	yieldFunc = js.FuncOf(astroYield)
	astroObj.Set("call", callFunc)
	astroObj.Set("cancel", cancelFunc)
	astroObj.Set("on", onFunc)
	astroObj.Set("off", offFunc)
	js.Global().Set("astro", astroObj)
	select {} // main must not end: the bridge lives as long as the page
}

// astroCall runs the method in its own goroutine and returns a Promise that
// resolves with the JSON envelope, so the JS thread stays free during a scan.
func astroCall(this js.Value, args []js.Value) any {
	method, argsJSON := "", "[]"
	if len(args) > 0 && args[0].Type() == js.TypeString {
		method = args[0].String()
	}
	if len(args) > 1 && args[1].Type() == js.TypeString {
		argsJSON = args[1].String()
	}
	var executor js.Func
	executor = js.FuncOf(func(this js.Value, pargs []js.Value) any {
		if len(pargs) == 0 {
			return nil
		}
		resolve := pargs[0]
		// Start on a JS timer, so that the Promise reaches the caller before
		// the calculation begins and holds this single thread.
		var starter js.Func
		starter = js.FuncOf(func(this js.Value, _ []js.Value) any {
			defer starter.Release()
			go func() { resolve.Invoke(runCall(method, argsJSON)) }()
			return nil
		})
		js.Global().Call("setTimeout", starter, 0)
		return nil
	})
	promise := js.Global().Get("Promise").New(executor)
	executor.Release() // the Promise constructor has called it already
	return promise
}

// runCall runs one method and always answers with an envelope, turning a panic
// into the general sentence instead of letting it escape.
func runCall(method, argsJSON string) (text string) {
	defer func() {
		if recover() != nil {
			text = errReply(apicore.MsgGeneral)
		}
	}()
	value, err := dispatch(method, argsJSON)
	if err != nil {
		message, _ := apicore.Translate(err)
		return errReply(message)
	}
	data, err := json.Marshal(reply{OK: true, Value: value})
	if err != nil {
		return errReply(apicore.MsgGeneral)
	}
	return string(data)
}

func errReply(message string) string {
	data, _ := json.Marshal(reply{OK: false, Error: message})
	return string(data)
}

func dispatch(method, argsJSON string) (any, error) {
	if strings.TrimSpace(argsJSON) == "" {
		argsJSON = "[]"
	}
	var args []json.RawMessage
	if err := json.Unmarshal([]byte(argsJSON), &args); err != nil {
		return nil, apicore.Say(apicore.MsgGeneral)
	}

	switch method {
	case "Names":
		return webapi.Names(), nil
	case "Read":
		var b model.BirthData
		if err := decodeArg(args, 0, &b); err != nil {
			return nil, err
		}
		return webapi.Read(b)
	case "Compare":
		var a, b model.BirthData
		if err := decodeArg(args, 0, &a); err != nil {
			return nil, err
		}
		if err := decodeArg(args, 1, &b); err != nil {
			return nil, err
		}
		return webapi.Compare(a, b)
	case "TransitAt":
		var natal model.BirthData
		if err := decodeArg(args, 0, &natal); err != nil {
			return nil, err
		}
		at, err := argTime(args, 1)
		if err != nil {
			return nil, err
		}
		return webapi.TransitAt(natal, at)
	case "SkyAt":
		at, err := argTime(args, 0)
		if err != nil {
			return nil, err
		}
		return webapi.SkyAt(at)
	case "SkyPath":
		from, err := argTime(args, 0)
		if err != nil {
			return nil, err
		}
		var minutes, count int
		if err := decodeArg(args, 1, &minutes); err != nil {
			return nil, err
		}
		if err := decodeArg(args, 2, &count); err != nil {
			return nil, err
		}
		return webapi.SkyPath(from, minutes, count)
	case "SkyPaces":
		from, err := argTime(args, 0)
		if err != nil {
			return nil, err
		}
		var count int
		if err := decodeArg(args, 1, &count); err != nil {
			return nil, err
		}
		return webapi.SkyPaces(from, count)
	case "SkyEvents":
		from, err := argTime(args, 0)
		if err != nil {
			return nil, err
		}
		to, err := argTime(args, 1)
		if err != nil {
			return nil, err
		}
		return webapi.SkyEvents(from, to)
	case "Scan":
		var wire scanWire
		if err := decodeArg(args, 0, &wire); err != nil {
			return nil, err
		}
		from, err := parseTime(wire.From)
		if err != nil {
			return nil, err
		}
		to, err := parseTime(wire.To)
		if err != nil {
			return nil, err
		}
		return runScan(model.ScanRequest{Natal: wire.Natal, From: from, To: to, Bodies: wire.Bodies})
	case "CheckName":
		var name string
		if err := decodeArg(args, 0, &name); err != nil {
			return nil, err
		}
		var b model.BirthData
		if err := decodeArg(args, 1, &b); err != nil {
			return nil, err
		}
		return webapi.CheckName(name, b)
	case "ZoneOffsets":
		var timezone string
		if err := decodeArg(args, 0, &timezone); err != nil {
			return nil, err
		}
		return webapi.ZoneOffsets(timezone)
	case "AllPlaces":
		return webapi.AllPlaces(), nil
	case "Places":
		var query string
		if err := decodeArg(args, 0, &query); err != nil {
			return nil, err
		}
		return webapi.Places(query)
	case "PlacesOnline":
		var query string
		if err := decodeArg(args, 0, &query); err != nil {
			return nil, err
		}
		return webapi.PlacesOnline(context.Background(), query)
	case "ExportOptions":
		return webapi.ExportOptions(), nil
	case "ExportPreview":
		var req apicore.ExportRequest
		if err := decodeArg(args, 0, &req); err != nil {
			return nil, err
		}
		return webapi.ExportPreview(req)
	case "ExportContent":
		var req apicore.ExportRequest
		if err := decodeArg(args, 0, &req); err != nil {
			return nil, err
		}
		name, mimeType, data, err := webapi.ExportContent(req)
		if err != nil {
			return nil, err
		}
		return exportContent{Name: name, MimeType: mimeType, Data: data}, nil
	}
	return nil, apicore.Say(apicore.MsgGeneral)
}

func decodeArg(args []json.RawMessage, i int, into any) error {
	if i >= len(args) {
		return apicore.Say(apicore.MsgGeneral)
	}
	if err := json.Unmarshal(args[i], into); err != nil {
		if strings.Contains(err.Error(), "parsing time") {
			return apicore.Say(msgBadTime)
		}
		return apicore.Say(apicore.MsgGeneral)
	}
	return nil
}

func argTime(args []json.RawMessage, i int) (time.Time, error) {
	var s string
	if err := decodeArg(args, i, &s); err != nil {
		return time.Time{}, err
	}
	return parseTime(s)
}

// parseTime accepts RFC3339 with or without fractional seconds, as the UI and
// Wails send it.
func parseTime(s string) (time.Time, error) {
	t, err := time.Parse(time.RFC3339Nano, s)
	if err != nil {
		return time.Time{}, apicore.Say(msgBadTime)
	}
	return t, nil
}

func runScan(req model.ScanRequest) (model.ScanResult, error) {
	scanJob.mu.Lock()
	if scanJob.cancel != nil {
		scanJob.mu.Unlock()
		return model.ScanResult{}, apicore.Say("กำลังค้นหาอยู่ กรุณารอให้เสร็จหรือกดยกเลิกก่อน")
	}
	ctx, cancel := context.WithCancel(context.Background())
	scanJob.cancel = cancel
	scanJob.mu.Unlock()
	defer func() {
		cancel()
		scanJob.mu.Lock()
		scanJob.cancel = nil
		scanJob.mu.Unlock()
	}()
	last := time.Now()
	return webapi.Scan(ctx, req, func(done float64) {
		emit("scan:progress", done)
		if time.Since(last) >= 50*time.Millisecond {
			last = time.Now()
			yieldToJS()
		}
	})
}

// astroYield is the setTimeout callback that resumes a calculation paused in
// yieldToJS.
func astroYield(this js.Value, args []js.Value) any {
	yieldState.mu.Lock()
	done := yieldState.done
	yieldState.done = nil
	yieldState.mu.Unlock()
	if done != nil {
		close(done)
	}
	return nil
}

// yieldToJS blocks the calling goroutine until JavaScript's event loop has run
// another task. Without it a CPU-bound Go wasm call holds the one thread and
// no timer or click can be handled until it ends.
func yieldToJS() {
	done := make(chan struct{})
	yieldState.mu.Lock()
	yieldState.done = done
	yieldState.mu.Unlock()
	js.Global().Call("setTimeout", yieldFunc, 0)
	<-done
}

// astro.cancel(method) stops the running scan. Its promise then resolves with
// the "ยกเลิกแล้ว" envelope.
func astroCancel(this js.Value, args []js.Value) any {
	if len(args) == 0 || args[0].Type() != js.TypeString || args[0].String() != "Scan" {
		return nil
	}
	scanJob.mu.Lock()
	cancel := scanJob.cancel
	scanJob.mu.Unlock()
	if cancel != nil {
		cancel()
	}
	return nil
}

func astroOn(this js.Value, args []js.Value) any {
	if len(args) < 2 || args[0].Type() != js.TypeString || args[1].Type() != js.TypeFunction {
		return nil
	}
	event, fn := args[0].String(), args[1]
	listeners.mu.Lock()
	if listeners.m == nil {
		listeners.m = map[string][]js.Value{}
	}
	listeners.m[event] = append(listeners.m[event], fn)
	listeners.mu.Unlock()
	return nil
}

func astroOff(this js.Value, args []js.Value) any {
	if len(args) < 2 || args[0].Type() != js.TypeString || args[1].Type() != js.TypeFunction {
		return nil
	}
	event, fn := args[0].String(), args[1]
	listeners.mu.Lock()
	defer listeners.mu.Unlock()
	list := listeners.m[event]
	out := list[:0]
	for _, f := range list {
		if !f.Equal(fn) {
			out = append(out, f)
		}
	}
	if len(out) == 0 {
		delete(listeners.m, event)
	} else {
		listeners.m[event] = out
	}
	return nil
}

// emit calls every listener of an event. It may run on a goroutine of a call.
func emit(event string, value float64) {
	listeners.mu.Lock()
	fns := append([]js.Value(nil), listeners.m[event]...)
	listeners.mu.Unlock()
	for _, fn := range fns {
		fn.Invoke(value)
	}
}
