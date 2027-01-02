package server

import (
	webpush "github.com/SherClockHolmes/webpush-go"

	"yonder/internal/pair"
)

// Los mismos mensajes que web/src/connection.ts
type incoming struct {
	Type         string                `json:"type"`
	Token        string                `json:"token"`
	Lat          float64               `json:"lat"`
	Lon          float64               `json:"lon"`
	Accuracy     float64               `json:"accuracy"`
	Subscription *webpush.Subscription `json:"subscription"`
}

type partnerView struct {
	Name     string         `json:"name"`
	Look     pair.Look      `json:"look"`
	Online   bool           `json:"online"`
	SeenAt   int64          `json:"seenAt"`
	Location *pair.Location `json:"location"`
}

type outgoing struct {
	Type     string       `json:"type"`
	VAPIDKey string       `json:"vapidKey,omitempty"`
	Look     pair.Look    `json:"look,omitempty"`
	Partner  *partnerView `json:"partner,omitempty"`
	Kind     string       `json:"kind,omitempty"`
	To       string       `json:"to,omitempty"`
}
