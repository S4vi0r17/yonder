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
	maxPeople     = 2
	maxNameLength = 20
	maxFailures   = 20
	failureWindow = 15 * time.Minute
)

var (
	ErrWrongKey = errors.New("la clave no es correcta")
	ErrLocked   = errors.New("demasiados intentos, espera unos minutos")
	ErrBadName  = errors.New("el nombre debe tener entre 1 y 20 letras")
	ErrBadLook  = errors.New("ese personaje no existe")
	ErrFull     = errors.New("ya hay dos personas conectadas")
	ErrUnknown  = errors.New("esta persona ya no está en la pareja")
)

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

	people := slices.DeleteFunc(slices.Clone(p.saved.People), func(person Person) bool { return person.ID == request.Replace })
	if len(people) >= maxPeople {
		return "", ErrFull
	}
	token := rand.Text()
	people = append(people, Person{ID: freePlace(people), Name: name, Look: request.Look, TokenHash: HashToken(token), SeenAt: nowMillis()})
	return token, p.commit(people)
}

func freePlace(people []Person) int {
	if len(people) > 0 && people[0].ID == 1 {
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

func (p *Pair) People() []Person {
	p.mu.Lock()
	defer p.mu.Unlock()
	return slices.Clone(p.saved.People)
}

func (p *Pair) Authenticate(token string) bool {
	tokenHash := HashToken(token)
	return slices.ContainsFunc(p.People(), func(person Person) bool { return person.TokenHash == tokenHash })
}

// Both devuelve a quien tiene el token y a su pareja, si ya llegó.
func (p *Pair) Both(token string) (me Person, partner *Person, err error) {
	tokenHash, found := HashToken(token), false
	for _, person := range p.People() {
		if person.TokenHash == tokenHash {
			me, found = person, true
		} else {
			partner = &person
		}
	}
	if !found {
		return Person{}, nil, ErrUnknown
	}
	return me, partner, nil
}

func (p *Pair) Leave(token string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	tokenHash := HashToken(token)
	return p.commit(slices.DeleteFunc(slices.Clone(p.saved.People), func(person Person) bool {
		return person.TokenHash == tokenHash
	}))
}

func (p *Pair) MarkSeen(token string) error {
	return p.update(token, func(*Person) {})
}

// SetLocation guarda solo la última ubicación; con nil la borra.
func (p *Pair) SetLocation(token string, location *Location) error {
	return p.update(token, func(person *Person) {
		if location != nil {
			location.At = nowMillis()
		}
		person.Location = location
	})
}

func (p *Pair) SetPush(token string, subscription *webpush.Subscription) error {
	return p.update(token, func(person *Person) { person.Push = subscription })
}

// ForgetPush borra una suscripción vencida, salvo que el celular ya haya mandado otra.
func (p *Pair) ForgetPush(endpoint string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	people := slices.Clone(p.saved.People)
	for i := range people {
		if people[i].Push != nil && people[i].Push.Endpoint == endpoint {
			people[i].Push = nil
		}
	}
	return p.commit(people)
}

func (p *Pair) update(token string, change func(*Person)) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	tokenHash := HashToken(token)
	people := slices.Clone(p.saved.People)
	i := slices.IndexFunc(people, func(person Person) bool { return person.TokenHash == tokenHash })
	if i < 0 {
		return ErrUnknown
	}
	people[i].SeenAt = nowMillis()
	change(&people[i])
	return p.commit(people)
}

// Se llama con mu tomado. La memoria cambia solo si el disco aceptó el cambio.
func (p *Pair) commit(people []Person) error {
	next := p.saved
	next.People = people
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
