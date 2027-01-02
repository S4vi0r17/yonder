package server

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"yonder/internal/pair"
)

const helloTimeout = 10 * time.Second

type hub struct {
	pair     *pair.Pair
	notifier Notifier

	// Protege clients, nudgedAt e isClosing.
	mu        sync.Mutex
	isClosing bool
	clients   map[*client]struct{}
	nudgedAt  map[string]time.Time

	connections sync.WaitGroup
}

func newHub(p *pair.Pair, notifier Notifier) *hub {
	return &hub{pair: p, notifier: notifier, clients: map[*client]struct{}{}, nudgedAt: map[string]time.Time{}}
}

func (h *hub) connect(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer conn.CloseNow()
	conn.SetReadLimit(8192)

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	c, err := h.readHello(ctx, conn)
	if err != nil {
		// Un saludo que se corta por mala señal no le quita el lugar a nadie.
		if errors.Is(err, pair.ErrUnknown) {
			dismiss(conn)
		}
		return
	}

	if !h.add(c) {
		return
	}
	defer h.remove(c)
	go func() {
		defer cancel()
		c.write(ctx)
	}()
	h.read(ctx, c)
}

func (h *hub) readHello(ctx context.Context, conn *websocket.Conn) (*client, error) {
	ctx, cancel := context.WithTimeout(ctx, helloTimeout)
	defer cancel()
	var hello incoming
	if err := wsjson.Read(ctx, conn, &hello); err != nil {
		return nil, err
	}
	if hello.Type != "hello" || !h.pair.Authenticate(hello.Token) {
		return nil, pair.ErrUnknown
	}
	return newClient(hello.Token, conn), nil
}

func (h *hub) add(c *client) bool {
	h.mu.Lock()
	if h.isClosing {
		h.mu.Unlock()
		return false
	}
	h.connections.Add(1)
	h.clients[c] = struct{}{}
	h.mu.Unlock()
	h.saveLastSeen(c)
	h.refresh()
	return true
}

func (h *hub) remove(c *client) {
	defer h.connections.Done()
	h.mu.Lock()
	delete(h.clients, c)
	h.mu.Unlock()
	h.saveLastSeen(c)
	h.refresh()
}

func (h *hub) close() {
	h.mu.Lock()
	h.isClosing = true
	for c := range h.clients {
		c.conn.CloseNow()
	}
	h.mu.Unlock()
	h.connections.Wait()
}

func (h *hub) saveLastSeen(c *client) {
	if err := h.pair.MarkSeen(c.token); err != nil && !errors.Is(err, pair.ErrUnknown) {
		slog.Error("no se pudo guardar la última conexión", "error", err)
	}
}

func (h *hub) read(ctx context.Context, c *client) {
	for {
		_, raw, err := c.conn.Read(ctx)
		if err != nil {
			return
		}
		var message incoming
		if err := json.Unmarshal(raw, &message); err != nil {
			c.conn.Close(websocket.StatusUnsupportedData, "")
			return
		}
		if err := h.handle(ctx, c, message); err != nil {
			if !errors.Is(err, pair.ErrUnknown) {
				slog.Error("no se pudo atender el mensaje", "type", message.Type, "error", err)
			}
			return
		}
	}
}

func (h *hub) handle(ctx context.Context, c *client, message incoming) error {
	switch message.Type {
	case "location":
		location := pair.Location{Lat: message.Lat, Lon: message.Lon, Accuracy: message.Accuracy}
		if !location.Valid() {
			return nil
		}
		if err := h.pair.SetLocation(c.token, &location); err != nil {
			return err
		}
		h.refresh()
	case "hide":
		if err := h.pair.SetLocation(c.token, nil); err != nil {
			return err
		}
		h.refresh()
	case "push":
		if s := message.Subscription; s != nil && !strings.HasPrefix(s.Endpoint, "https://") {
			return nil
		}
		return h.pair.SetPush(c.token, message.Subscription)
	case "miss", "ask":
		return h.nudge(ctx, c, message.Type)
	case "leave":
		if err := h.pair.Leave(c.token); err != nil {
			return err
		}
		h.refresh()
	}
	return nil
}

// refresh manda a cada celular su vista de la pareja y despide a los que perdieron su lugar.
func (h *hub) refresh() {
	h.mu.Lock()
	defer h.mu.Unlock()
	vapidKey, _ := h.pair.VAPID()
	for c := range h.clients {
		me, partner, err := h.pair.Both(c.token)
		if err != nil {
			// Espera al celular; en otra goroutine no retiene mu.
			go dismiss(c.conn)
			continue
		}
		state := outgoing{Type: "state", VAPIDKey: vapidKey, Look: me.Look}
		if partner != nil {
			state.Partner = &partnerView{
				Name:     partner.Name,
				Look:     partner.Look,
				Online:   h.isOnline(partner.TokenHash),
				SeenAt:   partner.SeenAt,
				Location: partner.Location,
			}
		}
		c.send(state)
	}
}

// Se llama con mu tomado.
func (h *hub) isOnline(tokenHash string) bool {
	for c := range h.clients {
		if pair.HashToken(c.token) == tokenHash {
			return true
		}
	}
	return false
}
