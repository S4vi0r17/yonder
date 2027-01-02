package server

import (
	"context"
	"io/fs"
	"net/http"
	"strings"

	webpush "github.com/SherClockHolmes/webpush-go"

	"yonder/internal/pair"
	"yonder/internal/push"
)

type Notifier interface {
	Send(ctx context.Context, to *webpush.Subscription, message push.Message) error
}

type Server struct {
	http.Handler
	hub *hub
}

// Close despide a los celulares conectados y espera a que se guarde su última conexión.
func (s *Server) Close() { s.hub.close() }

func New(p *pair.Pair, notifier Notifier, web fs.FS) *Server {
	hub := newHub(p, notifier)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("POST /api/join", handleJoin(p, hub.refresh))
	mux.HandleFunc("GET /api/ws", hub.connect)
	mux.Handle("GET /", serveWeb(web))
	return &Server{Handler: withSecurityHeaders(mux), hub: hub}
}

func serveWeb(web fs.FS) http.Handler {
	files := http.FileServerFS(web)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cache := "no-cache"
		if strings.HasPrefix(r.URL.Path, "/assets/") {
			cache = "public, max-age=31536000, immutable"
		}
		w.Header().Set("Cache-Control", cache)
		files.ServeHTTP(w, r)
	})
}

func withSecurityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		header := w.Header()
		header.Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
		header.Set("Permissions-Policy", "geolocation=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self), camera=(), microphone=()")
		header.Set("Referrer-Policy", "no-referrer")
		header.Set("X-Content-Type-Options", "nosniff")
		next.ServeHTTP(w, r)
	})
}
