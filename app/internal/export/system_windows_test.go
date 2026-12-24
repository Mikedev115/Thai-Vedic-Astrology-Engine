package export

import (
	"context"
	"os"
	"path/filepath"
	"syscall"
	"testing"
)

// open holds a file the way another program does.
func open(t *testing.T, path string, access, share uint32) {
	t.Helper()
	name, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		t.Fatal(err)
	}
	h, err := syscall.CreateFile(name, access, share, nil, syscall.OPEN_EXISTING, 0, 0)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { syscall.CloseHandle(h) })
}

func TestTargetInUse(t *testing.T) {
	for name, how := range map[string][2]uint32{
		"as Word does":       {syscall.GENERIC_READ | syscall.GENERIC_WRITE, 0},
		"as Acrobat does":    {syscall.GENERIC_READ, syscall.FILE_SHARE_READ},
		"as a text editor":   {syscall.GENERIC_READ, syscall.FILE_SHARE_READ | syscall.FILE_SHARE_WRITE},
		"by a simple reader": {syscall.GENERIC_READ, syscall.FILE_SHARE_READ | syscall.FILE_SHARE_WRITE | syscall.FILE_SHARE_DELETE},
	} {
		t.Run(name, func(t *testing.T) {
			dir := t.TempDir()
			path := filepath.Join(dir, "เปิดอยู่.pdf")
			if err := os.WriteFile(path, []byte("เดิม"), 0o644); err != nil {
				t.Fatal(err)
			}
			t.Run("write", func(t *testing.T) {
				open(t, path, how[0], how[1])
				err := WriteFile(path, []byte("ใหม่"))
				if how[1]&syscall.FILE_SHARE_DELETE != 0 && err == nil {
					return // Windows allows it: the reader keeps the old content
				}
				if KindOf(err) != FileInUse {
					t.Errorf("got %v", err)
				}
				// It fails at once, before a browser is started.
				if err := WritePDF(context.Background(), path, Natal{}); KindOf(err) != FileInUse && KindOf(err) != BadInput {
					t.Errorf("WritePDF: %v", err)
				}
				onlyFiles(t, dir, "เปิดอยู่.pdf")
			})
			got, err := os.ReadFile(path)
			if err != nil || string(got) != "เดิม" && string(got) != "ใหม่" {
				t.Errorf("the file is now %q (%v)", got, err)
			}
		})
	}
}

func TestDiskErrors(t *testing.T) {
	for code, want := range map[syscall.Errno]Kind{
		32: FileInUse, 33: FileInUse, 39: DiskFull, 112: DiskFull, 123: BadPath, 5: NoPermission, 3: NoFolder, 1117: WriteFailed,
	} {
		err := diskError("a", &os.PathError{Op: "write", Path: "a", Err: code})
		if KindOf(err) != want {
			t.Errorf("error %d is %s, want %s", int(code), KindOf(err), want)
		}
	}
}
