package pair

import (
	"errors"
	"path/filepath"
	"testing"
)

const key = "clave-de-prueba"

func open(t *testing.T) *Pair {
	t.Helper()
	p, err := Open(filepath.Join(t.TempDir(), "yonder.json"), key)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

func join(t *testing.T, p *Pair, name string, replace int) string {
	t.Helper()
	token, err := p.Join(JoinRequest{Key: key, Name: name, Look: ShortHair, Replace: replace})
	if err != nil {
		t.Fatal(err)
	}
	return token
}

func TestThirdPersonMustReplaceSomeone(t *testing.T) {
	p := open(t)
	romeo, juliet := join(t, p, "Romeo", 0), join(t, p, "Julieta", 0)

	if _, err := p.Join(JoinRequest{Key: key, Name: "Paris", Look: ShortHair}); !errors.Is(err, ErrFull) {
		t.Fatalf("esperaba ErrFull, llegó %v", err)
	}

	newPhone := join(t, p, "Romeo", 1)
	if p.Authenticate(romeo) {
		t.Error("el celular reemplazado sigue entrando")
	}
	me, partner, err := p.Both(newPhone)
	if err != nil || me.ID != 1 || partner == nil || partner.Name != "Julieta" {
		t.Errorf("pareja equivocada: %+v %+v %v", me, partner, err)
	}
	if !p.Authenticate(juliet) {
		t.Error("quien se quedó perdió su lugar")
	}
}

func TestLeavingFreesThePlace(t *testing.T) {
	p := open(t)
	romeo := join(t, p, "Romeo", 0)
	join(t, p, "Julieta", 0)

	if err := p.Leave(romeo); err != nil {
		t.Fatal(err)
	}
	again := join(t, p, "Romeo", 0)
	if me, _, _ := p.Both(again); me.ID != 1 {
		t.Errorf("esperaba el lugar 1, llegó %d", me.ID)
	}
}

func TestKeyLocksAfterManyFailures(t *testing.T) {
	p := open(t)
	for range maxFailures {
		if _, err := p.Join(JoinRequest{Key: "otra", Name: "Paris", Look: ShortHair}); !errors.Is(err, ErrWrongKey) {
			t.Fatalf("esperaba ErrWrongKey, llegó %v", err)
		}
	}
	if _, err := p.Join(JoinRequest{Key: key, Name: "Romeo", Look: ShortHair}); !errors.Is(err, ErrLocked) {
		t.Errorf("esperaba ErrLocked, llegó %v", err)
	}
}

func TestPairSurvivesRestart(t *testing.T) {
	p := open(t)
	token := join(t, p, "Romeo", 0)
	if err := p.SetLocation(token, &Location{Lat: -12.05, Lon: -77.04}); err != nil {
		t.Fatal(err)
	}

	reopened, err := Open(p.path, key)
	if err != nil {
		t.Fatal(err)
	}
	me, _, err := reopened.Both(token)
	if err != nil || me.Location == nil || me.Location.Lat != -12.05 {
		t.Errorf("se perdió la ubicación: %+v %v", me, err)
	}
	if reopened.saved.VAPIDPublic != p.saved.VAPIDPublic {
		t.Error("cambiaron las llaves: los avisos ya activados dejarían de llegar")
	}
}
