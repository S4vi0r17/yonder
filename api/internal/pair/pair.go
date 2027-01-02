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
	maxHearts     = 2
	maxNameLength = 20
	maxFailures   = 20
	failureWindow = 15 * time.Minute
)

var (
	ErrWrongKey = errors.New("la clave no es correcta")
	ErrLocked   = errors.New("demasiados intentos, espera unos minutos")
	ErrBadName  = errors.New("el nombre debe tener entre 1 y 20 letras")
	ErrBadLook  = errors.New("ese personaje no existe")
	ErrFull     = errors.New("ya hay dos corazones conectados")
	ErrUnknown  = errors.New("este corazón ya no está en la pareja")
)

type Location struct {
	Lat      float64 `json:"lat"`
	Lon      float64 `json:"lon"`
	Accuracy float64 `json:"accuracy"`
	At       int64   `json:"at"` // milisegundos, como Date.nowMillis()
}

func (l Location) Valid() bool {
	return l.Lat >= -90 && l.Lat <= 90 && l.Lon >= -180 && l.Lon <= 180 && l.Accuracy >= 0
}

// Look es el personaje que cada quien elige para el mapa.
type Look string

const (
	ShortHair Look = "short"
	LongHair  Look = "long"
)

type JoinRequest struct {
	Key  string `json:"key"`
	Name string `json:"name"`
	Look Look   `json:"look"`
	// El lugar de quien se va; cero si no reemplaza a nadie.
	Replace int `json:"replace"`
}

type Heart struct {
	ID        int                   `json:"id"`
	Name      string                `json:"name"`
	Look      Look                  `json:"look"`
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
	saved        savedPair
	failures     int
	failuresFrom time.Time
}

func Open(path, key string) (*Pair, error) {
	saved, err := load(path)
	if err != nil {
		return nil, err
	}
	if saved.VAPIDPrivate == "" {
		if saved.VAPIDPrivate, saved.VAPIDPublic, err = webpush.GenerateVAPIDKeys(); err != nil {
			return nil, err
		}
		if err := save(path, saved); err != nil {
			return nil, err
		}
	}
	return &Pair{key: key, path: path, saved: saved}, nil
}

func (p *Pair) VAPID() (public, private string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.saved.VAPIDPublic, p.saved.VAPIDPrivate
}

// Join ocupa un lugar y devuelve el token con el que ese celular vuelve a entrar.
func (p *Pair) Join(request JoinRequest) (string, error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	if err := p.checkKey(request.Key); err != nil {
		return "", err
	}
	name := strings.TrimSpace(request.Name)
	if name == "" || utf8.RuneCountInString(name) > maxNameLength {
		return "", ErrBadName
	}
	if request.Look != ShortHair && request.Look != LongHair {
		return "", ErrBadLook
	}

	hearts := slices.DeleteFunc(slices.Clone(p.saved.Hearts), func(h Heart) bool { return h.ID == request.Replace })
	if len(hearts) >= maxHearts {
		return "", ErrFull
	}
	token := rand.Text()
	hearts = append(hearts, Heart{ID: freePlace(hearts), Name: name, Look: request.Look, TokenHash: HashToken(token), SeenAt: nowMillis()})
	return token, p.commit(hearts)
}

func freePlace(hearts []Heart) int {
	if len(hearts) > 0 && hearts[0].ID == 1 {
		return 2
	}
	return 1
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
	return slices.Clone(p.saved.Hearts)
}

func (p *Pair) Authenticate(token string) bool {
	tokenHash := HashToken(token)
	return slices.ContainsFunc(p.Hearts(), func(h Heart) bool { return h.TokenHash == tokenHash })
}

// Both devuelve a quien tiene el token y a su pareja, si ya llegó.
func (p *Pair) Both(token string) (me Heart, partner *Heart, err error) {
	tokenHash, found := HashToken(token), false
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
	tokenHash := HashToken(token)
	return p.commit(slices.DeleteFunc(slices.Clone(p.saved.Hearts), func(h Heart) bool {
		return h.TokenHash == tokenHash
	}))
}

func (p *Pair) MarkSeen(token string) error {
	return p.update(token, func(*Heart) {})
}

// SetLocation guarda solo la última ubicación; con nil la borra.
func (p *Pair) SetLocation(token string, location *Location) error {
	return p.update(token, func(h *Heart) {
		if location != nil {
			location.At = nowMillis()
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
	hearts := slices.Clone(p.saved.Hearts)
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
	tokenHash := HashToken(token)
	hearts := slices.Clone(p.saved.Hearts)
	i := slices.IndexFunc(hearts, func(h Heart) bool { return h.TokenHash == tokenHash })
	if i < 0 {
		return ErrUnknown
	}
	hearts[i].SeenAt = nowMillis()
	change(&hearts[i])
	return p.commit(hearts)
}

// Se llama con mu tomado. La memoria cambia solo si el disco aceptó el cambio.
func (p *Pair) commit(hearts []Heart) error {
	next := p.saved
	next.Hearts = hearts
	if err := save(p.path, next); err != nil {
		return err
	}
	p.saved = next
	return nil
}

func HashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func nowMillis() int64 { return time.Now().UnixMilli() }
