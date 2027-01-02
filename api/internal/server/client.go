package server

import (
	"context"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

const (
	pingInterval = 25 * time.Second
	writeTimeout = 10 * time.Second
)

type client struct {
	token  string
	conn   *websocket.Conn
	outbox chan outgoing
}

func newClient(token string, conn *websocket.Conn) *client {
	return &client{token: token, conn: conn, outbox: make(chan outgoing, 16)}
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

// Va como mensaje y no como código de cierre: el proxy de Render se queda con el código.
func dismiss(conn *websocket.Conn) {
	ctx, cancel := context.WithTimeout(context.Background(), writeTimeout)
	defer cancel()
	if err := wsjson.Write(ctx, conn, outgoing{Type: "lostPlace"}); err != nil {
		return
	}
	conn.Close(websocket.StatusNormalClosure, "")
}
