package server

import (
	"context"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"testing/fstest"
	"time"

	webpush "github.com/SherClockHolmes/webpush-go"
	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"yonder/internal/pair"
	"yonder/internal/push"
)

const key = "clave-de-prueba"

type fakeNotifier struct {
	sent chan push.Message
	err  error
}

func (f fakeNotifier) Send(_ context.Context, _ *webpush.Subscription, message push.Message) error {
	f.sent <- message
	return f.err
}

type phone struct {
	t    *testing.T
	conn *websocket.Conn
}

func start(t *testing.T, notifier Notifier) (*pair.Pair, string) {
	t.Helper()
	p, err := pair.Open(filepath.Join(t.TempDir(), "yonder.json"), key)
	if err != nil {
		t.Fatal(err)
	}
	yonder := New(p, notifier, fstest.MapFS{})
	listener := httptest.NewServer(yonder)
	t.Cleanup(listener.Close)
	t.Cleanup(yonder.Close)
	return p, listener.URL + "/api/ws"
}

func join(t *testing.T, p *pair.Pair, name string, replace int) string {
	t.Helper()
	token, err := p.Join(pair.JoinRequest{Key: key, Name: name, Look: pair.LongHair, Replace: replace})
	if err != nil {
		t.Fatal(err)
	}
	return token
}

func dial(t *testing.T, url, token string) phone {
	t.Helper()
	conn, _, err := websocket.Dial(t.Context(), url, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.CloseNow() })
	f := phone{t, conn}
	f.say(incoming{Type: "hello", Token: token})
	return f
}

func (f phone) say(message incoming) {
	f.t.Helper()
	if err := wsjson.Write(f.t.Context(), f.conn, message); err != nil {
		f.t.Fatal(err)
	}
}

func (f phone) waitFor(accept func(outgoing) bool) outgoing {
	f.t.Helper()
	ctx, cancel := context.WithTimeout(f.t.Context(), 5*time.Second)
	defer cancel()
	for {
		var message outgoing
		if err := wsjson.Read(ctx, f.conn, &message); err != nil {
			f.t.Fatalf("no llegó lo esperado: %v", err)
		}
		if accept(message) {
			return message
		}
	}
}

func (f phone) waitForClose() websocket.StatusCode {
	f.t.Helper()
	ctx, cancel := context.WithTimeout(f.t.Context(), 5*time.Second)
	defer cancel()
	for {
		if _, _, err := f.conn.Read(ctx); err != nil {
			return websocket.CloseStatus(err)
		}
	}
}

func TestEachPhoneSeesTheOthersLocation(t *testing.T) {
	p, url := start(t, fakeNotifier{})
	romeo := dial(t, url, join(t, p, "Romeo", 0))
	juliet := dial(t, url, join(t, p, "Julieta", 0))

	romeo.say(incoming{Type: "location", Lat: -12.05, Lon: -77.04, Accuracy: 8})
	state := juliet.waitFor(func(m outgoing) bool { return m.Partner != nil && m.Partner.Location != nil })
	if state.Partner.Name != "Romeo" || state.Partner.Look != pair.LongHair || !state.Partner.Online || state.Partner.Location.Lat != -12.05 {
		t.Errorf("estado equivocado: %+v", state.Partner)
	}

	romeo.say(incoming{Type: "hide"})
	juliet.waitFor(func(m outgoing) bool { return m.Partner != nil && m.Partner.Location == nil })
}

func TestMissBecomesPushWhenPartnerIsAway(t *testing.T) {
	notifier := fakeNotifier{sent: make(chan push.Message, 1)}
	p, url := start(t, notifier)
	romeo := dial(t, url, join(t, p, "Romeo", 0))
	julietToken := join(t, p, "Julieta", 0)
	if err := p.SetPush(julietToken, &webpush.Subscription{Endpoint: "https://ejemplo.test/1"}); err != nil {
		t.Fatal(err)
	}

	romeo.say(incoming{Type: "miss"})
	if to := romeo.waitFor(func(m outgoing) bool { return m.Type == "delivered" }).To; to != "push" {
		t.Errorf("esperaba push, llegó %s", to)
	}
	if message := <-notifier.sent; message != (push.Message{Kind: "miss", From: "Romeo"}) {
		t.Errorf("aviso equivocado: %+v", message)
	}
}

func TestExpiredSubscriptionIsForgotten(t *testing.T) {
	p, url := start(t, fakeNotifier{sent: make(chan push.Message, 1), err: push.ErrExpired})
	romeo := dial(t, url, join(t, p, "Romeo", 0))
	julietToken := join(t, p, "Julieta", 0)
	if err := p.SetPush(julietToken, &webpush.Subscription{Endpoint: "https://ejemplo.test/1"}); err != nil {
		t.Fatal(err)
	}

	romeo.say(incoming{Type: "miss"})
	if to := romeo.waitFor(func(m outgoing) bool { return m.Type == "delivered" }).To; to != "nowhere" {
		t.Errorf("esperaba nowhere, llegó %s", to)
	}
	if juliet, _, _ := p.Both(julietToken); juliet.Push != nil {
		t.Error("la suscripción vencida sigue guardada")
	}
}

func TestPhoneWithoutPlaceIsDisconnected(t *testing.T) {
	p, url := start(t, fakeNotifier{})
	token := join(t, p, "Romeo", 0)
	romeo := dial(t, url, token)
	romeo.waitFor(func(m outgoing) bool { return m.Type == "state" })

	romeo.say(incoming{Type: "leave"})
	if code := romeo.waitForClose(); code != closeUnknown {
		t.Errorf("esperaba %d, llegó %d", closeUnknown, code)
	}
	if code := dial(t, url, token).waitForClose(); code != closeUnknown {
		t.Errorf("el token viejo debía rechazarse, llegó %d", code)
	}
}
