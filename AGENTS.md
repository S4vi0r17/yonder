# Yonder

Brújula para dos personas que apunta de una a la otra. Un binario de Go (`api/`) que lleva adentro una web de
TypeScript y Canvas (`web/`), instalable como PWA.

Este archivo es para cualquier agente de IA. El repo es la única fuente de verdad: lo que valga recordar se
escribe aquí o en `docs/`, no en la memoria de un agente. Otros repos no son referencia: ni sus
convenciones ni sus decisiones valen aquí, salvo que se pida traer algo de ellos.

| Antes de…                                              | Leer                                    |
| ------------------------------------------------------ | --------------------------------------- |
| Escribir cualquier cosa                                | [conventions.md](docs/conventions.md)   |
| Cambiar cómo se conectan los celulares o qué se guarda | [architecture.md](docs/architecture.md) |
| Cambiar algo ya elegido                                | [decisions.md](docs/decisions.md)       |
| Empezar algo nuevo                                     | [roadmap.md](docs/roadmap.md)           |

## Reglas

- La ubicación de dos personas es lo más delicado que hay aquí. Se guarda solo la última y nunca va a los logs.
- Hay exactamente dos lugares. Nada se diseña para tres.
- La brújula se entiende de un vistazo, caminando. Lo que compite con la aguja sobra.
- La solución más simple. Una dependencia nueva se pregunta.
- `bun run check` en verde antes de commitear. Push solo si se pide.
