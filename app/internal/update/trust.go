package update

import (
	"crypto/tls"
	"crypto/x509"
	"net/http"
)

// trustAlso makes a transport accept one more certificate, for testCert.
func trustAlso(t *http.Transport, cert *x509.Certificate) {
	roots, err := x509.SystemCertPool()
	if err != nil {
		roots = x509.NewCertPool()
	}
	roots.AddCert(cert)
	t.TLSClientConfig = &tls.Config{RootCAs: roots}
}
