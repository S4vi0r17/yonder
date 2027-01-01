// Package pair guarda a las dos personas: quiénes son y dónde se las vio por última vez.
package pair

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	webpush "github.com/SherClockHolmes/webpush-go"
)

const (
	size          = 2
	maxNameLength = 20
	maxFailures   = 20
	failureWindow = 15 * time.Minute
)

var (
	ErrWrongKey = errors.New("la clave no es correcta")
	ErrLocked   = errors.New("demasiados intentos, espera unos minutos")
	ErrBadName  = errors.New("el nombre debe tener entre 1 y 20 letras")
	ErrFull     = errors.New("ya hay dos corazones conectados")
	ErrUnknown  = errors.New("este corazón ya no está en la pareja")
)

type Location struct {
	Lat      float64 `json:"lat"`
	Lon      float64 `json:"lon"`
	Accuracy float64 `json:"accuracy"`
	At       int64   `json:"at"` // milisegundos, como Date.now()
}

func (l Location) Valid() bool {
	return l.Lat >= -90 && l.Lat <= 90 && l.Lon >= -180 && l.Lon <= 180 && l.Accuracy >= 0
}

type Heart struct {
	ID        int                   `json:"id"`
	Name      string                `json:"name"`
	TokenHash string                `json:"tokenHash"`
	SeenAt    int64                 `json:"seenAt"`
	Location  *Location             `json:"location,omitempty"`
	Push      *webpush.Subscription `json:"push,omitempty"`
}

type Pair struct {
	key  string
	path string

	// Protege todo lo de abajo; cada conexión llega desde su propia goroutine.
	mu           sync.Mutex
	data         data
	failures     int
	failuresFrom time.Time
}

func Open(path, key string) (*Pair, error) {
	d, err := load(path)
	if err != nil {
		return nil, err
	}
	if d.VAPIDPrivate == "" {
		if d.VAPIDPrivate, d.VAPIDPublic, err = webpush.GenerateVAPIDKeys(); err != nil {
			return nil, err
		}
		if err := save(path, d); err != nil {
			return nil, err
		}
	}
	return &Pair{key: key, path: path, data: d}, nil
}

func (p *Pair) VAPID() (public, private string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.data.VAPIDPublic, p.data.VAPIDPrivate
}

// Join ocupa un lugar libre, o el de `replace` si no es cero, y devuelve el token del celular.
func (p *Pair) Join(key, name string, replace int) (string, error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	if err := p.checkKey(key); err != nil {
		return "", err
	}
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > maxNameLength {
		return "", ErrBadName
	}

	hearts := slices.DeleteFunc(slices.Clone(p.data.Hearts), func(h Heart) bool { return h.ID == replace })
	if len(hearts) >= size {
		return "", ErrFull
	}
	id := 1
	if len(hearts) == 1 && hearts[0].ID == 1 {
		id = 2
	}

	token := rand.Text()
	hearts = append(hearts, Heart{ID: id, Name: name, TokenHash: Hash(token), SeenAt: now()})
	return token, p.commit(hearts)
}

func (p *Pair) checkKey(key string) error {
	if time.Since(p.failuresFrom) > failureWindow {
		p.failures, p.failuresFrom = 0, time.Now()
	}
	if p.failures >= maxFailures {
		return ErrLocked
	}
	given, want := sha256.Sum256([]byte(key)), sha256.Sum256([]byte(p.key))
	if subtle.ConstantTimeCompare(given[:], want[:]) != 1 {
		p.failures++
		return ErrWrongKey
	}
	return nil
}

func (p *Pair) Hearts() []Heart {
	p.mu.Lock()
	defer p.mu.Unlock()
	return slices.Clone(p.data.Hearts)
}

func (p *Pair) Authenticate(token string) bool {
	tokenHash := Hash(token)
	return slices.ContainsFunc(p.Hearts(), func(h Heart) bool { return h.TokenHash == tokenHash })
}

// Both devuelve a quien tiene el token y a su pareja, si ya llegó.
func (p *Pair) Both(token string) (me Heart, partner *Heart, err error) {
	tokenHash, found := Hash(token), false
	for _, h := range p.Hearts() {
		if h.TokenHash == tokenHash {
			me, found = h, true
		} else {
			partner = &h
		}
	}
	if !found {
		return Heart{}, nil, ErrUnknown
	}
	return me, partner, nil
}

func (p *Pair) Leave(token string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	tokenHash := Hash(token)
	return p.commit(slices.DeleteFunc(slices.Clone(p.data.Hearts), func(h Heart) bool {
		return h.TokenHash == tokenHash
	}))
}

func (p *Pair) Seen(token string) error {
	return p.update(token, func(h *Heart) {})
}

// SetLocation guarda solo la última ubicación; con nil la borra.
func (p *Pair) SetLocation(token string, location *Location) error {
	return p.update(token, func(h *Heart) {
		if location != nil {
			location.At = now()
		}
		h.Location = location
	})
}

func (p *Pair) SetPush(token string, subscription *webpush.Subscription) error {
	return p.update(token, func(h *Heart) { h.Push = subscription })
}

// ForgetPush borra una suscripción vencida, salvo que el celular ya haya mandado otra.
func (p *Pair) ForgetPush(endpoint string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	hearts := slices.Clone(p.data.Hearts)
	for i := range hearts {
		if hearts[i].Push != nil && hearts[i].Push.Endpoint == endpoint {
			hearts[i].Push = nil
		}
	}
	return p.commit(hearts)
}

func (p *Pair) update(token string, change func(*Heart)) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	tokenHash := Hash(token)
	hearts := slices.Clone(p.data.Hearts)
	i := slices.IndexFunc(hearts, func(h Heart) bool { return h.TokenHash == tokenHash })
	if i < 0 {
		return ErrUnknown
	}
	hearts[i].SeenAt = now()
	change(&hearts[i])
	return p.commit(hearts)
}

// Se llama con mu tomado. La memoria cambia solo si el disco aceptó el cambio.
func (p *Pair) commit(hearts []Heart) error {
	next := p.data
	next.Hearts = hearts
	if err := save(p.path, next); err != nil {
		return err
	}
	p.data = next
	return nil
}

func Hash(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func now() int64 { return time.Now().UnixMilli() }
