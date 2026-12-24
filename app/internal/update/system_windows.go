package update

import (
	"errors"
	"fmt"
	"io/fs"
	"syscall"
)

// canRename opens the program with the right to delete it, which renaming needs.
func canRename(path string) error {
	const deleteAccess = 0x10000
	name, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return err
	}
	h, err := syscall.CreateFile(name, deleteAccess, syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE|syscall.FILE_SHARE_DELETE,
		nil, syscall.OPEN_EXISTING, syscall.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		return err
	}
	return syscall.CloseHandle(h)
}

func diskError(err error) error {
	const handleDiskFull, diskFull = syscall.Errno(39), syscall.Errno(112)
	switch {
	case errors.Is(err, handleDiskFull), errors.Is(err, diskFull):
		return fmt.Errorf("%w: %w", ErrDiskFull, err)
	case errors.Is(err, fs.ErrPermission):
		return fmt.Errorf("%w: %w", ErrFolder, err)
	}
	return err
}
