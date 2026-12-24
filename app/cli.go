package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"slices"
	"strings"
	"time"

	"aetoxastro/internal/columns"
)

// The command line program, astro.exe. It calls the same App as the window, so
// both calculate, check and save in the same way; main_cli.go starts it, and
// docs/cli.md is the manual. Answers go to out, everything else to err.

// cli is one run of the program.
type cli struct {
	app  *App
	in   io.Reader
	out  io.Writer
	err  io.Writer
	asks bool // somebody is there to answer a question
	now  func() time.Time
}

// usageError is a mistake in the command itself. The program then ends with 2
// instead of 1.
type usageError string

func (e usageError) Error() string { return string(e) }

const (
	exitOK = iota
	exitFailed
	exitUsage
)

// command is one thing the program can do. setup declares the flags and returns
// what runs after they are read, so that the help can list them.
type command struct {
	name     string // one or two words
	args     string // for the help
	min, max int    // number of arguments
	short    string
	more     string
	setup    func(c *cli, f *flag.FlagSet) func(args []string) error
}

// find returns the command the arguments start with, and what follows it.
func find(args []string) (*command, []string) {
	for words := min(2, len(args)); words > 0; words-- {
		name := strings.Join(args[:words], " ")
		for i := range commands {
			if commands[i].name == name {
				return &commands[i], args[words:]
			}
		}
	}
	return nil, args
}

// run carries out one command line and returns the exit code.
func (c *cli) run(args []string) int {
	err := c.dispatch(args)
	if err == nil {
		return exitOK
	}
	text := err.Error()
	code := exitFailed
	if e, ok := errors.AsType[usageError](err); ok {
		text, code = string(e)+"\nดูวิธีใช้ด้วย astro help", exitUsage
	} else {
		text, _ = translate(err) // what came through call is Thai already
	}
	fmt.Fprintln(c.err, text)
	return code
}

func (c *cli) dispatch(args []string) error {
	if len(args) == 0 {
		c.help()
		return nil
	}
	switch args[0] {
	case "help", "-h", "--help", "-?", "/?":
		if len(args) == 1 {
			c.help()
			return nil
		}
		cmd, rest := find(args[1:])
		if cmd == nil || len(rest) > 0 {
			return usageError("ไม่มีคำสั่ง “" + strings.Join(args[1:], " ") + "”")
		}
		c.helpFor(cmd)
		return nil
	case "-v", "--version":
		args = []string{"version"}
	}
	cmd, rest := find(args)
	if cmd == nil {
		return usageError("ไม่มีคำสั่ง “" + args[0] + "”")
	}
	flags := newFlags(cmd)
	body := cmd.setup(c, flags)
	rest, err := parseFlags(flags, rest)
	if errors.Is(err, flag.ErrHelp) {
		c.helpFor(cmd)
		return nil
	}
	if err != nil {
		return usageError("ตัวเลือกของ " + cmd.name + " ไม่ถูกต้อง: " + flagText(err))
	}
	if len(rest) < cmd.min || len(rest) > cmd.max {
		return usageError("ใช้แบบนี้: astro " + strings.TrimSpace(cmd.name+" "+cmd.args))
	}
	return body(rest)
}

// flagText puts the common errors of the flag package into Thai.
func flagText(err error) string {
	text := err.Error()
	for _, x := range [][2]string{
		{"flag provided but not defined: -", "ไม่มี --"},
		{"flag needs an argument: -", "ต้องใส่ค่าหลัง --"},
	} {
		if name, ok := strings.CutPrefix(text, x[0]); ok {
			return x[1] + strings.TrimPrefix(name, "-")
		}
	}
	return text
}

func newFlags(cmd *command) *flag.FlagSet {
	f := flag.NewFlagSet(cmd.name, flag.ContinueOnError)
	f.SetOutput(io.Discard)
	return f
}

// parseFlags takes flags before, between and after the arguments. Behind -- there
// are only arguments.
func parseFlags(f *flag.FlagSet, args []string) (rest []string, err error) {
	var after []string
	if i := slices.Index(args, "--"); i >= 0 {
		args, after = args[:i], args[i+1:]
	}
	for {
		if err := f.Parse(args); err != nil {
			return nil, err
		}
		if f.NArg() == 0 {
			return append(rest, after...), nil
		}
		rest, args = append(rest, f.Arg(0)), f.Args()[1:]
	}
}

func (c *cli) help() {
	var b strings.Builder
	b.WriteString("Astro " + version.String() + " โหราศาสตร์ไทย แบบคำสั่ง\n\nวิธีใช้: astro <คำสั่ง> [ตัวเลือก]\n\n")
	var rows []columns.Row
	for _, cmd := range commands {
		rows = append(rows, columns.Row{Cells: []string{"  " + strings.TrimSpace(cmd.name+" "+cmd.args), cmd.short}})
	}
	columns.Table(&b, nil, rows)
	b.WriteString(`
<ดวง> คือเลขหรือชื่อของดวงในคลัง หรือข้อมูลเกิดในเครื่องหมายคำพูด:
  astro natal 3
  astro natal สมชาย
  astro natal "14/5/2533 08:30 @เมืองเชียงใหม่"
  astro compare "ก 14/5/2533 08:30 @ปัว น่าน" "ข 2535-07-25 08:20 @London 51.5074,-0.1278,Europe/London"

ปีเป็น พ.ศ. ใส่ --ce เมื่อพิมพ์ปี ค.ศ.
ดูตัวเลือกของแต่ละคำสั่ง: astro help <คำสั่ง>
`)
	io.WriteString(c.out, b.String())
}

func (c *cli) helpFor(cmd *command) {
	var b strings.Builder
	b.WriteString(cmd.short + "\n\nวิธีใช้: astro " + strings.TrimSpace(cmd.name+" "+cmd.args))
	flags := newFlags(cmd)
	cmd.setup(c, flags)
	var rows []columns.Row
	flags.VisitAll(func(f *flag.Flag) {
		value, text := flag.UnquoteUsage(f)
		rows = append(rows, columns.Row{Cells: []string{strings.TrimRight("  --"+f.Name+" "+value, " "), text}})
	})
	if len(rows) > 0 {
		b.WriteString(" [ตัวเลือก]\n\n")
		columns.Table(&b, nil, rows)
	} else {
		b.WriteString("\n")
	}
	if cmd.more != "" {
		b.WriteString("\n" + cmd.more + "\n")
	}
	io.WriteString(c.out, b.String())
}

// show writes an answer as JSON or as text.
func (c *cli) show(asJSON bool, value any, text func(b *strings.Builder)) error {
	if asJSON {
		e := json.NewEncoder(c.out)
		e.SetEscapeHTML(false)
		e.SetIndent("", "  ")
		return e.Encode(value)
	}
	var b strings.Builder
	text(&b)
	_, err := io.WriteString(c.out, b.String())
	return err
}

// confirm asks before something that cannot be taken back.
func (c *cli) confirm(question string, yes bool) error {
	if yes {
		return nil
	}
	if !c.asks {
		return usageError(question + " ใส่ --yes เพื่อยืนยัน")
	}
	fmt.Fprint(c.err, columns.Line(question)+" (y/N) ")
	answer, _ := bufio.NewReader(c.in).ReadString('\n')
	switch strings.ToLower(strings.TrimSpace(answer)) {
	case "y", "yes", "ใช่":
		return nil
	}
	return say(msgCanceled)
}

// terminal is the desktop of the command line. Only the progress is shown: the
// commands ask and save by themselves.
type terminal struct {
	w     io.Writer
	shown bool // the progress may be shown
}

func (t *terminal) emit(_ string, data any) {
	done, ok := data.(float64)
	if !ok || !t.shown {
		return
	}
	if done >= 1 {
		fmt.Fprint(t.w, "\r      \r")
		return
	}
	fmt.Fprintf(t.w, "\r%3.0f%% ", done*100)
}

var errNoWindow = errors.New("the command line has no window")

func (t *terminal) askSave(string, string, fileFilter) (string, error) { return "", errNoWindow }
func (t *terminal) open(string) error                                  { return errNoWindow }
func (t *terminal) reveal(string) error                                { return errNoWindow }
func (t *terminal) ask(string, string) (answer, error)                 { return noAnswer, errNoWindow }
func (t *terminal) quit()                                              {}
