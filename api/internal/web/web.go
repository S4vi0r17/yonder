// Package web lleva dentro del binario el frontend compilado.
package web

import (
	"embed"
	"io/fs"
	"os"
)

// Dist lo escribe `bun run build`; .gitkeep deja compilar en un clon nuevo.
//
//go:embed all:dist
var dist embed.FS

// Files usa la carpeta dir si se indica: en desarrollo la web cambia sin recompilar Go.
func Files(dir string) (fs.FS, error) {
	if dir != "" {
		return os.DirFS(dir), nil
	}
	return fs.Sub(dist, "dist")
}
