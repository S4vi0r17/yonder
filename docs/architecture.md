# Arquitectura

```mermaid
flowchart LR
  A[Celular 1] <-->|WebSocket| S[Binario de Go]
  B[Celular 2] <-->|WebSocket| S
  S --> D[(yonder.json)]
  S -->|app cerrada| P[Servicio push] --> B
```

Cada celular manda su ubicación y recibe la del otro. El rumbo se calcula en el celular, con su propia brújula.

| Carpeta | Qué hace |
|---|---|
| `api/internal/pair` | Los dos lugares, la clave y el archivo |
| `api/internal/server` | HTTP y conexiones en vivo |
| `api/internal/push` | Notificaciones |
| `api/internal/web` | La web compilada, dentro del binario |
| `web/src/scene` | El dibujo en Canvas |
| `web/src` | Sensores, conexión, pantallas y textos en español e inglés |

## Entrar

`POST /api/join` con `name`, `key`, `look` (el personaje: `short` o `long`) y, para reemplazar a alguien, `replace` con su número de lugar.
Devuelve un token que identifica al celular. Con los dos lugares ocupados responde 409 y quiénes son.
Tras 20 claves malas en 15 minutos, nadie entra hasta que pase ese tiempo.

## Mensajes

Por `/api/ws`. El primero es siempre `hello` con el token.

| Del celular | Qué hace |
|---|---|
| `location` | Guarda la última ubicación |
| `hide` | La borra |
| `miss`, `ask` | «Te extraño» y «¿dónde estás?» |
| `push` | Guarda a dónde mandar los avisos |
| `leave` | Libera el lugar |

| Del servidor | Cuándo |
|---|---|
| `state` | Cambió algo de la otra persona |
| `nudge` | Llegó un `miss` o un `ask` |
| `delivered` | A dónde llegó el que mandó: `screen`, `push` o `nowhere` |
| `lostPlace` | Ese celular ya no tiene lugar y debe entrar de nuevo |

Con la app oculta, el celular se desconecta: así el
servidor sabe que toca mandar una notificación.

## Límites

- Con la app cerrada no se actualiza la ubicación: una web no puede.
- La aguja usa el norte magnético del celular y el rumbo, el geográfico. La diferencia depende del lugar.
