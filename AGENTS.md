# Yonder

Brújula para dos personas. El servidor es Go (`api/`) y lleva adentro la web, hecha con TypeScript y Canvas (`web/`).

Lo que haya que recordar se escribe en este repo. Las convenciones de otros repos no aplican aquí.

Antes de escribir código, lee [conventions.md](docs/conventions.md). Si vas a tocar la conexión o lo que se guarda,
[architecture.md](docs/architecture.md). Si vas a cambiar algo ya decidido, [decisions.md](docs/decisions.md).

## Reglas

- La ubicación es privada: se guarda solo la última y nunca va a los logs.
- Son dos personas. Nada se diseña para tres.
- La brújula se tiene que entender de un vistazo, caminando.
- Lo más simple que funcione. Antes de sumar una dependencia, pregunta.
- `bun run check` tiene que pasar antes de un commit. Push solo si te lo piden.
