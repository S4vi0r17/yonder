import { defineConfig } from 'vite';

export default defineConfig({
  // El binario de Go lleva esta carpeta adentro
  build: {
    outDir: '../api/internal/web/dist',
    emptyOutDir: true,
    // La política de seguridad del servidor no acepta fuentes incrustadas como data:
    assetsInlineLimit: 0,
  },
  server: { proxy: { '/api': { target: 'http://localhost:3200', ws: true } } },
});
