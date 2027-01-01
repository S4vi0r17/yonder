package pair

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
)

type data struct {
	Hearts       []Heart `json:"hearts"`
	VAPIDPublic  string  `json:"vapidPublic"`
	VAPIDPrivate string  `json:"vapidPrivate"`
}

func load(path string) (data, error) {
	var d data
	raw, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return d, nil
	}
	if err != nil {
		return d, err
	}
	if err := json.Unmarshal(raw, &d); err != nil {
		return d, fmt.Errorf("%s está dañado: %w", path, err)
	}
	return d, nil
}

// Se escribe aparte y se renombra; un corte a mitad no deja el archivo a medias.
func save(path string, d data) error {
	raw, err := json.MarshalIndent(d, "", "  ")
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
