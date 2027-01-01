// Package web lleva dentro del binario el frontend compilado.
package web

import (
	"embed"
	"io/fs"
)

// Dist lo escribe `pnpm build`; .gitkeep deja compilar en un clon nuevo.
//
//go:embed all:dist
var dist embed.FS

func Files() (fs.FS, error) {
	return fs.Sub(dist, "dist")
}
