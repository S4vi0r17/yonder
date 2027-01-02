package pair

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
)

type savedPair struct {
	People       []Person `json:"people"`
	VAPIDPublic  string   `json:"vapidPublic"`
	VAPIDPrivate string   `json:"vapidPrivate"`
}

func load(path string) (savedPair, error) {
	var saved savedPair
	raw, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return saved, nil
	}
	if err != nil {
		return saved, err
	}
	if err := json.Unmarshal(raw, &saved); err != nil {
		return saved, fmt.Errorf("%s está dañado: %w", path, err)
	}
	return saved, nil
}

// Se escribe aparte y se renombra; un corte a mitad no deja el archivo a medias.
func save(path string, saved savedPair) error {
	raw, err := json.MarshalIndent(saved, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return err
	}
	file, err := os.CreateTemp(filepath.Dir(path), ".yonder-*")
	if err != nil {
		return err
	}
	defer os.Remove(file.Name())

	_, err = file.Write(raw)
	if err := errors.Join(err, file.Sync(), file.Close()); err != nil {
		return err
	}
	return os.Rename(file.Name(), path)
}
