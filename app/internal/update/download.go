package update

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"
)

// A download waits in the folder of the program, because only there renaming is
// enough to install it.
const tempStart, tempEnd = ".aetox-update-", ".tmp"

// Download writes the program of a release to a new file in dir and returns its
// path. The file is complete and the published one; after any error it is gone.
// progress gets 0 to 1.
func (s *Source) Download(ctx context.Context, r *Release, dir string, progress func(float64)) (path string, err error) {
	f, err := os.CreateTemp(dir, tempStart+"*"+tempEnd)
	if err != nil {
		return "", diskError(err)
	}
	defer func() {
		if err != nil {
			f.Close()
			os.Remove(f.Name())
		}
	}()

	timed, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)
	alarm := time.AfterFunc(s.stall, func() { cancel(ErrTimeout) })
	defer alarm.Stop()
	fail := func(err error) error {
		if ctx.Err() == nil && errors.Is(context.Cause(timed), ErrTimeout) {
			return ErrTimeout
		}
		return broken(ctx, err)
	}

	resp, err := s.get(timed, r.url, s.fileHosts)
	if err != nil {
		return "", fail(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("%w: status %d", ErrService, resp.StatusCode)
	}
	if resp.ContentLength >= 0 && resp.ContentLength != r.Size {
		return "", fmt.Errorf("%w: %d bytes offered, not %d", ErrDamaged, resp.ContentLength, r.Size)
	}

	sum := sha256.New()
	buf := make([]byte, 64<<10)
	var done int64
	shown := 0.0
	progress(0)
	for {
		n, readErr := resp.Body.Read(buf)
		if n > 0 {
			alarm.Reset(s.stall)
			if done += int64(n); done > r.Size {
				return "", fmt.Errorf("%w: it is too long", ErrDamaged)
			}
			sum.Write(buf[:n])
			if _, err := f.Write(buf[:n]); err != nil {
				return "", diskError(err)
			}
			if part := float64(done) / float64(r.Size); part-shown >= 0.01 || part == 1 { // no flood of events
				shown = part
				progress(part)
			}
		}
		if readErr == io.EOF {
			break
		}
		if readErr != nil {
			return "", fail(readErr)
		}
	}
	// A stopped request can end like a whole answer.
	if err := context.Cause(timed); err != nil && done < r.Size {
		return "", fail(err)
	}
	if done != r.Size || !bytes.Equal(sum.Sum(nil), r.sum[:]) {
		return "", fmt.Errorf("%w: %d bytes with another checksum", ErrDamaged, done)
	}
	if err := errors.Join(f.Sync(), f.Close()); err != nil {
		return "", diskError(err)
	}
	return f.Name(), nil
}

// Verify checks a downloaded file once more, right before it is used.
func (r *Release) Verify(path string) error {
	f, err := os.Open(path)
	if err != nil {
		return fmt.Errorf("%w: %w", ErrDamaged, err)
	}
	defer f.Close()
	sum := sha256.New()
	n, err := io.Copy(sum, f)
	if err != nil {
		return fmt.Errorf("%w: %w", ErrDamaged, err)
	}
	if n != r.Size || !bytes.Equal(sum.Sum(nil), r.sum[:]) {
		return ErrDamaged
	}
	return nil
}
