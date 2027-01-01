//go:build js && wasm

package apicore

// storeKnown is empty in WebAssembly: internal/store does not build there, so
// no error of the store can reach the page.
var storeKnown []Known

// NameError is the error for a name that is only spaces. It carries the same
// Thai text as store.ErrName, which the desktop build returns.
func NameError() error { return Say("กรุณาใส่ชื่อ") }
