package main

import (
	"aetoxastro/internal/apicore"
	"aetoxastro/internal/store"
)

const (
	msgGeneral  = apicore.MsgGeneral
	msgCanceled = apicore.MsgCanceled
)

// say is an error whose text is already meant for the user.
type say = apicore.Say

// subject names what an error is about, such as one of two charts.
type subject = apicore.Subject

func about(name string, err error) error { return apicore.About(name, err) }

// known are the errors of the inner packages with their Thai text, in the shape
// the log and the tests of this package read them.
var known = func() []struct {
	err  error
	text string
	log  bool
} {
	list := apicore.KnownErrors()
	out := make([]struct {
		err  error
		text string
		log  bool
	}, len(list))
	for i, k := range list {
		out[i].err, out[i].text, out[i].log = k.Err, k.Text, k.Log
	}
	return out
}()

// translate turns any error into a short Thai sentence. Its second result says
// whether the error belongs in the log.
func translate(err error) (text string, unexpected bool) { return apicore.Translate(err) }

// thaiNotes puts the remarks of an import into Thai.
func thaiNotes(r *store.ImportResult) { apicore.ThaiNotes(r) }
