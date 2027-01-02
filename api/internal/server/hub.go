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

	webpush "github.com/SherClockHolmes/webpush-go"
	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"yonder/internal/pair"
	"yonder/internal/push"
)

const (
	helloTimeout  = 10 * time.Second
	pingInterval  = 25 * time.Second
	writeTimeout  = 10 * time.Second
	nudgeCooldown = 4 * time.Second
)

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

type client struct {
	token  string
	conn   *websocket.Conn
	outbox chan outgoing
}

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
	return &client{token: hello.Token, conn: conn, outbox: make(chan outgoing, 16)}, nil
}

// Va como mensaje y no como código de cierre: el proxy de Render se queda con el código.
func dismiss(conn *websocket.Conn) {
	ctx, cancel := context.WithTimeout(context.Background(), writeTimeout)
	defer cancel()
	if err := wsjson.Write(ctx, conn, outgoing{Type: "lostPlace"}); err != nil {
		return
	}
	conn.Close(websocket.StatusNormalClosure, "")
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

// Los mensajes pasan por outbox para que un celular lento no detenga al resto.
func (c *client) write(ctx context.Context) {
	ping := time.NewTicker(pingInterval)
	defer ping.Stop()
	for {
		var err error
		select {
		case <-ctx.Done():
			return
		case message := <-c.outbox:
			writeCtx, cancel := context.WithTimeout(ctx, writeTimeout)
			err = wsjson.Write(writeCtx, c.conn, message)
			cancel()
		case <-ping.C:
			pingCtx, cancel := context.WithTimeout(ctx, writeTimeout)
			err = c.conn.Ping(pingCtx)
			cancel()
		}
		if err != nil {
			return
		}
	}
}

func (c *client) send(message outgoing) {
	select {
	case c.outbox <- message:
	default:
		// Un celular que no lee se desconecta; al volver recibe el estado completo.
		c.conn.CloseNow()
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
