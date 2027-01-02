package server

import (
	"context"
	"errors"
	"log/slog"
	"time"

	webpush "github.com/SherClockHolmes/webpush-go"

	"yonder/internal/pair"
	"yonder/internal/push"
)

const nudgeCooldown = 4 * time.Second

func (h *hub) nudge(ctx context.Context, c *client, kind string) error {
	me, partner, err := h.pair.Both(c.token)
	if err != nil {
		return err
	}
	if partner == nil || !h.canNudge(me.TokenHash) {
		return nil
	}

	to := "nowhere"
	if h.showOnScreen(partner.TokenHash, kind) {
		to = "screen"
	} else if partner.Push != nil && h.notify(ctx, partner.Push, push.Message{Kind: kind, From: me.Name}) {
		to = "push"
	}
	c.send(outgoing{Type: "delivered", Kind: kind, To: to})
	return nil
}

func (h *hub) notify(ctx context.Context, subscription *webpush.Subscription, message push.Message) (sent bool) {
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	err := h.notifier.Send(ctx, subscription, message)
	if err == nil {
		return true
	}
	slog.Warn("no se pudo enviar el aviso", "error", err)
	if errors.Is(err, push.ErrExpired) {
		if err := h.pair.ForgetPush(subscription.Endpoint); err != nil {
			slog.Error("no se pudo borrar la suscripción vencida", "error", err)
		}
	}
	return false
}

func (h *hub) canNudge(tokenHash string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if time.Since(h.nudgedAt[tokenHash]) < nudgeCooldown {
		return false
	}
	h.nudgedAt[tokenHash] = time.Now()
	return true
}

func (h *hub) showOnScreen(tokenHash, kind string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	shown := false
	for c := range h.clients {
		if pair.HashToken(c.token) == tokenHash {
			c.send(outgoing{Type: "nudge", Kind: kind})
			shown = true
		}
	}
	return shown
}
