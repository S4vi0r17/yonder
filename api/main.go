// Yonder: una brújula para dos personas que apunta de una a la otra.
package main

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"yonder/internal/pair"
	"yonder/internal/push"
	"yonder/internal/server"
	"yonder/internal/web"
)

const minKeyLength = 8

func main() {
	run := serve
	if len(os.Args) == 2 && os.Args[1] == "health" {
		run = checkHealth
	}
	if err := run(); err != nil {
		slog.Error(err.Error())
		os.Exit(1)
	}
}

func port() string { return cmp.Or(os.Getenv("PORT"), "3200") }

func serve() error {
	key, publicURL := os.Getenv("PAIR_KEY"), os.Getenv("PUBLIC_URL")
	if len(key) < minKeyLength {
		return fmt.Errorf("PAIR_KEY debe tener al menos %d caracteres", minKeyLength)
	}
	if !strings.HasPrefix(publicURL, "https://") {
		return errors.New("PUBLIC_URL debe empezar con https://")
	}

	couple, err := pair.Open(filepath.Join(cmp.Or(os.Getenv("DATA_DIR"), "."), "yonder.json"), key)
	if err != nil {
		return err
	}
	files, err := web.Files(os.Getenv("WEB_DIR"))
	if err != nil {
		return err
	}
	publicKey, privateKey := couple.VAPID()
	sender := push.Sender{PublicURL: publicURL, PublicKey: publicKey, PrivateKey: privateKey}

	yonder := server.New(couple, sender, files)
	httpServer := &http.Server{
		Addr:              ":" + port(),
		Handler:           yonder,
		ReadHeaderTimeout: 10 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	failed := make(chan error, 1)
	go func() { failed <- httpServer.ListenAndServe() }()
	slog.Info("yonder escucha", "port", port())

	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		err := httpServer.Shutdown(shutdownCtx)
		yonder.Close()
		return err
	}
}

// La imagen no trae shell ni wget; Docker se pregunta al propio binario.
func checkHealth() error {
	client := http.Client{Timeout: 3 * time.Second}
	response, err := client.Get("http://localhost:" + port() + "/api/health")
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusNoContent {
		return fmt.Errorf("respondió %s", response.Status)
	}
	return nil
}
