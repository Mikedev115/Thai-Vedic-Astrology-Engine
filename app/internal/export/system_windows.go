package export

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

// Windows error codes that package syscall does not name.
const (
	errorSharingViolation = syscall.Errno(32)
	errorLockViolation    = syscall.Errno(33)
	errorHandleDiskFull   = syscall.Errno(39)
	errorDiskFull         = syscall.Errno(112)
	errorInvalidName      = syscall.Errno(123)
	errorPathTooLong      = syscall.Errno(206)
)

func diskErrorKind(err error) Kind {
	var code syscall.Errno
	if !errors.As(err, &code) {
		return ""
	}
	switch code {
	case errorSharingViolation, errorLockViolation:
		return FileInUse
	case errorHandleDiskFull, errorDiskFull:
		return DiskFull
	case errorInvalidName, errorPathTooLong:
		return BadPath
	}
	return ""
}

// canReplace opens an existing file with the right to delete it, which is what
// replacing needs. It fails when another program holds the file.
func canReplace(path string) error {
	const deleteAccess = 0x10000
	return tryOpen(path, deleteAccess, syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE|syscall.FILE_SHARE_DELETE)
}

// heldOpen reports whether any other program has the file open, even one that
// shares it fully. Windows calls replacing such a file "access denied".
func heldOpen(path string) bool {
	return errors.Is(tryOpen(path, syscall.GENERIC_READ, 0), errorSharingViolation)
}

func tryOpen(path string, access, share uint32) error {
	name, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return err
	}
	h, err := syscall.CreateFile(name, access, share, nil, syscall.OPEN_EXISTING, syscall.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		return err
	}
	return syscall.CloseHandle(h)
}

// lockFile holds a file that no one else can open meanwhile. Windows deletes it
// when it is released, also when this program ends without doing so.
func lockFile(path string) (release func(), err error) {
	const (
		deleteAccess  = 0x10000
		deleteOnClose = 0x04000000
	)
	name, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return nil, err
	}
	h, err := syscall.CreateFile(name, syscall.GENERIC_READ|deleteAccess, 0, nil, syscall.OPEN_ALWAYS,
		syscall.FILE_ATTRIBUTE_NORMAL|deleteOnClose, 0)
	if err != nil {
		return nil, err
	}
	return func() { syscall.CloseHandle(h) }, nil
}

// findBrowsers lists the installed Edge and Chrome, Edge first.
func findBrowsers() []string {
	var out []string
	add := func(path string) {
		path = strings.Trim(path, `"`)
		if !filepath.IsAbs(path) || slices.ContainsFunc(out, func(p string) bool { return strings.EqualFold(p, path) }) {
			return
		}
		if info, err := os.Stat(path); err == nil && info.Mode().IsRegular() {
			out = append(out, path)
		}
	}
	for _, b := range []struct{ exe, folder string }{
		{"msedge.exe", `Microsoft\Edge\Application`},
		{"chrome.exe", `Google\Chrome\Application`},
	} {
		for _, root := range []syscall.Handle{syscall.HKEY_LOCAL_MACHINE, syscall.HKEY_CURRENT_USER} {
			add(registryDefault(root, `SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\`+b.exe))
		}
		for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "ProgramW6432", "LOCALAPPDATA"} {
			if dir := os.Getenv(env); dir != "" {
				add(filepath.Join(dir, b.folder, b.exe))
			}
		}
	}
	return out
}

func registryDefault(root syscall.Handle, key string) string {
	name, err := syscall.UTF16PtrFromString(key)
	if err != nil {
		return ""
	}
	var h syscall.Handle
	if syscall.RegOpenKeyEx(root, name, 0, syscall.KEY_READ, &h) != nil {
		return ""
	}
	defer syscall.RegCloseKey(h)
	var kind uint32
	buf := make([]uint16, 1024)
	size := uint32(len(buf) * 2)
	if syscall.RegQueryValueEx(h, nil, nil, &kind, (*byte)(unsafe.Pointer(&buf[0])), &size) != nil || kind != syscall.REG_SZ {
		return ""
	}
	return syscall.UTF16ToString(buf[:min(int(size)/2, len(buf))])
}

var (
	kernel32                 = syscall.NewLazyDLL("kernel32.dll")
	createJobObject          = kernel32.NewProc("CreateJobObjectW")
	setInformationJobObject  = kernel32.NewProc("SetInformationJobObject")
	assignProcessToJobObject = kernel32.NewProc("AssignProcessToJobObject")
	terminateJobObject       = kernel32.NewProc("TerminateJobObject")
	queryJobObject           = kernel32.NewProc("QueryInformationJobObject")
	ntResumeProcess          = syscall.NewLazyDLL("ntdll.dll").NewProc("NtResumeProcess")
)

// jobLimits is JOBOBJECT_EXTENDED_LIMIT_INFORMATION.
type jobLimits struct {
	perProcessUserTime, perJobUserTime int64
	limitFlags                         uint32
	minWorkingSet, maxWorkingSet       uintptr
	activeProcessLimit                 uint32
	affinity                           uintptr
	priorityClass, schedulingClass     uint32
	ioCounters                         [6]uint64
	processMemory, jobMemory           uintptr
	peakProcessMemory, peakJobMemory   uintptr
}

// jobAccounting is JOBOBJECT_BASIC_ACCOUNTING_INFORMATION.
type jobAccounting struct {
	times                                 [4]int64
	pageFaults, total, active, terminated uint32
}

// endJob ends every process of the job and waits until they are gone, because
// until then their files cannot be removed.
func endJob(job uintptr) {
	const basicAccounting = 1
	terminateJobObject.Call(job, 1)
	for range 100 {
		var a jobAccounting
		ok, _, _ := queryJobObject.Call(job, basicAccounting, uintptr(unsafe.Pointer(&a)), unsafe.Sizeof(a), 0)
		if ok == 0 || a.active == 0 {
			return
		}
		time.Sleep(50 * time.Millisecond)
	}
}

// runGroup runs a browser with no window and with all its child processes in one
// Windows job. The job ends every one of them when the context ends, when the
// browser leaves some behind, and also when this app itself is killed.
func runGroup(cmd *exec.Cmd) error {
	const (
		extendedLimits = 9
		killOnClose    = 0x2000
		createNoWindow = 0x08000000
		startSuspended = 0x4
		setQuota       = 0x0100
		suspendResume  = 0x0800
	)
	job, _, err := createJobObject.Call(0, 0)
	if job == 0 {
		return err
	}
	defer syscall.CloseHandle(syscall.Handle(job))
	limits := jobLimits{limitFlags: killOnClose}
	if ok, _, err := setInformationJobObject.Call(job, extendedLimits, uintptr(unsafe.Pointer(&limits)), unsafe.Sizeof(limits)); ok == 0 {
		return err
	}
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: createNoWindow | startSuspended}
	cmd.Cancel = func() error {
		terminateJobObject.Call(job, 1)
		return cmd.Process.Kill()
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	// It starts suspended, so that it cannot start a child outside the job.
	if err := joinAndResume(job, cmd.Process.Pid, setQuota|suspendResume|syscall.PROCESS_TERMINATE); err != nil {
		cmd.Process.Kill()
		cmd.Wait()
		return err
	}
	err = cmd.Wait()
	endJob(job)
	return err
}

func joinAndResume(job uintptr, pid int, access uint32) error {
	p, err := syscall.OpenProcess(access, false, uint32(pid))
	if err != nil {
		return err
	}
	defer syscall.CloseHandle(p)
	if ok, _, err := assignProcessToJobObject.Call(job, uintptr(p)); ok == 0 {
		return fmt.Errorf("assign to job: %w", err)
	}
	if status, _, _ := ntResumeProcess.Call(uintptr(p)); status != 0 {
		return fmt.Errorf("resume: status %#x", status)
	}
	return nil
}
