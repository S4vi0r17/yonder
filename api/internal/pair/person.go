package pair

import webpush "github.com/SherClockHolmes/webpush-go"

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

type Person struct {
	ID        int                   `json:"id"`
	Name      string                `json:"name"`
	Look      Look                  `json:"look"`
	TokenHash string                `json:"tokenHash"`
	SeenAt    int64                 `json:"seenAt"`
	Location  *Location             `json:"location,omitempty"`
	Push      *webpush.Subscription `json:"push,omitempty"`
}
