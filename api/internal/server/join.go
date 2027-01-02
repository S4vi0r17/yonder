package server

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"yonder/internal/pair"
)

type takenPlace struct {
	ID     int    `json:"id"`
	Name   string `json:"name"`
	SeenAt int64  `json:"seenAt"`
}

func handleJoin(p *pair.Pair, onJoin func()) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var request pair.JoinRequest
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&request); err != nil {
			respond(w, http.StatusBadRequest, map[string]any{"error": "invalid"})
			return
		}

		token, err := p.Join(request)
		switch {
		case errors.Is(err, pair.ErrWrongKey):
			respond(w, http.StatusUnauthorized, map[string]any{"error": "wrongKey"})
		case errors.Is(err, pair.ErrLocked):
			respond(w, http.StatusTooManyRequests, map[string]any{"error": "locked"})
		case errors.Is(err, pair.ErrBadName):
			respond(w, http.StatusBadRequest, map[string]any{"error": "badName"})
		case errors.Is(err, pair.ErrBadLook):
			respond(w, http.StatusBadRequest, map[string]any{"error": "invalid"})
		case errors.Is(err, pair.ErrFull):
			respond(w, http.StatusConflict, map[string]any{"error": "full", "places": takenPlaces(p)})
		case err != nil:
			slog.Error("no se pudo guardar la pareja", "error", err)
			respond(w, http.StatusInternalServerError, map[string]any{"error": "server"})
		default:
			onJoin()
			respond(w, http.StatusCreated, map[string]any{"token": token})
		}
	}
}

func takenPlaces(p *pair.Pair) []takenPlace {
	places := []takenPlace{}
	for _, person := range p.People() {
		places = append(places, takenPlace{ID: person.ID, Name: person.Name, SeenAt: person.SeenAt})
	}
	return places
}

func respond(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Warn("respuesta cortada", "error", err)
	}
}
