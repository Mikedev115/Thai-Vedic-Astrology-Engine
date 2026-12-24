package export

import (
	"bytes"
	"context"
	"embed"
	"encoding/base64"
	"html/template"
	"io/fs"
	"sync"
)

// The fonts are static files of Inter and Noto Sans Thai from Google Fonts, as
// packed by Fontsource, with their licences (SIL Open Font License 1.1). They are
// static on purpose: Chromium turns a variable font into Type 3 glyphs, from
// which many PDF readers cannot copy the text correctly.
//
//go:embed fonts
var fontFiles embed.FS

//go:embed report.css
var reportCSS string

//go:embed report.tmpl
var reportTemplate string

var page = template.Must(template.New("page").Funcs(template.FuncMap{
	// The drawings hold numerals and fixed names only, never text from the user.
	"svg": func(s string) template.HTML { return template.HTML(s) },
}).Parse(reportTemplate))

var fontCSS = sync.OnceValue(func() template.CSS {
	var b bytes.Buffer
	for _, f := range []struct{ family, file, characters string }{
		{"AA Inter", "Inter", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215"},
		{"AA Inter", "InterExt", "U+0100-0130,U+0132-0151,U+0154-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF"},
		{"AA Thai", "NotoSansThai", "U+0E01-0E5B,U+200C-200D,U+25CC"},
	} {
		for _, weight := range []string{"400", "500", "600", "700"} {
			data, err := fontFiles.ReadFile("fonts/" + f.file + "-" + weight + ".woff2")
			if err != nil {
				panic(err) // the files are part of the program
			}
			b.WriteString(`@font-face{font-family:"` + f.family + `";font-weight:` + weight + `;unicode-range:` + f.characters + `;src:url("data:font/woff2;base64,`)
			b.WriteString(base64.StdEncoding.EncodeToString(data))
			b.WriteString("\")}\n")
		}
	}
	return template.CSS(b.String())
})

// Fonts holds the font files and their licence texts, for an about page.
func Fonts() fs.FS {
	sub, err := fs.Sub(fontFiles, "fonts")
	if err != nil {
		panic(err)
	}
	return sub
}

// HTML makes one self-contained page: fonts, styles and drawings are inside it
// and it loads nothing. It is what the PDF is printed from, and it also works as
// a print preview.
func HTML(r Report) ([]byte, error) {
	b, _, err := htmlPage(r)
	return b, err
}

// Preview makes what Bytes makes, but the page itself in place of a PDF, which
// takes no browser and no time. It refuses what the PDF would refuse.
func Preview(r Report, f Format) ([]byte, error) {
	if f != FormatPDF {
		return Bytes(context.Background(), r, f)
	}
	if err := checkLength(r); err != nil {
		return nil, err
	}
	return HTML(r)
}

// htmlPage also returns the title, which the PDF is later recognised by.
func htmlPage(r Report) ([]byte, string, error) {
	d, err := r.document()
	if err != nil {
		return nil, "", err
	}
	title := d.Kind + " " + d.Title
	class := ""
	switch n := baseLength(d.Title); {
	case n > 70:
		class = "longest"
	case n > 24:
		class = "long"
	}
	var b bytes.Buffer
	err = page.Execute(&b, map[string]any{
		"Doc": d, "PageTitle": title, "TitleClass": class,
		"Fonts": fontCSS(), "CSS": template.CSS(reportCSS),
	})
	if err != nil {
		return nil, "", badInput(err)
	}
	return b.Bytes(), title, nil
}
