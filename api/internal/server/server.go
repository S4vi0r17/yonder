// Package server atiende la web, la entrada a la pareja y la conexión en vivo.
package server

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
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
	mux.HandleFunc("POST /api/join", hub.join)
	mux.HandleFunc("GET /api/ws", hub.connect)
	mux.Handle("GET /", serveWeb(web))
	return &Server{Handler: withSecurityHeaders(mux), hub: hub}
}

type joinRequest struct {
	Key     string `json:"key"`
	Name    string `json:"name"`
	Replace int    `json:"replace"`
}

type takenPlace struct {
	ID     int    `json:"id"`
	Name   string `json:"name"`
	SeenAt int64  `json:"seenAt"`
}

func (h *hub) join(w http.ResponseWriter, r *http.Request) {
	var request joinRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&request); err != nil {
		respond(w, http.StatusBadRequest, map[string]any{"error": "invalid"})
		return
	}

	token, err := h.pair.Join(request.Key, request.Name, request.Replace)
	switch {
	case errors.Is(err, pair.ErrWrongKey):
		respond(w, http.StatusUnauthorized, map[string]any{"error": "wrongKey"})
	case errors.Is(err, pair.ErrLocked):
		respond(w, http.StatusTooManyRequests, map[string]any{"error": "locked"})
	case errors.Is(err, pair.ErrBadName):
		respond(w, http.StatusBadRequest, map[string]any{"error": "badName"})
	case errors.Is(err, pair.ErrFull):
		places := []takenPlace{}
		for _, heart := range h.pair.Hearts() {
			places = append(places, takenPlace{ID: heart.ID, Name: heart.Name, SeenAt: heart.SeenAt})
		}
		respond(w, http.StatusConflict, map[string]any{"error": "full", "hearts": places})
	case err != nil:
		slog.Error("no se pudo guardar la pareja", "error", err)
		respond(w, http.StatusInternalServerError, map[string]any{"error": "server"})
	default:
		h.refresh()
		respond(w, http.StatusCreated, map[string]any{"token": token})
	}
}

func respond(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Warn("respuesta cortada", "error", err)
	}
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
