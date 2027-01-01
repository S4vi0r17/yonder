// Package push envía las notificaciones que llegan con la app cerrada.
package push

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	webpush "github.com/SherClockHolmes/webpush-go"
)

var ErrExpired = errors.New("la suscripción ya no existe")

type Sender struct {
	PublicURL  string
	PublicKey  string
	PrivateKey string
}

type Message struct {
	Kind string `json:"kind"`
	From string `json:"from"`
}

func (s Sender) Send(ctx context.Context, to *webpush.Subscription, message Message) error {
	body, err := json.Marshal(message)
	if err != nil {
		return err
	}
	response, err := webpush.SendNotificationWithContext(ctx, body, to, &webpush.Options{
		// Apple rechaza el envío si no es un https o un correo reales.
		Subscriber:      s.PublicURL,
		VAPIDPublicKey:  s.PublicKey,
		VAPIDPrivateKey: s.PrivateKey,
		TTL:             int((24 * time.Hour).Seconds()),
		Urgency:         webpush.UrgencyHigh,
	})
	if err != nil {
		return err
	}
	defer response.Body.Close()

	switch {
	case response.StatusCode == http.StatusNotFound, response.StatusCode == http.StatusGone:
		return ErrExpired
	case response.StatusCode >= 300:
		return fmt.Errorf("el servicio de avisos respondió %s", response.Status)
	}
	return nil
}
