# Cómo funciona

```mermaid
flowchart LR
  A[Celular 1] <-->|WebSocket| S[Servidor]
  B[Celular 2] <-->|WebSocket| S
  S --> D[(yonder.json)]
  S -->|app cerrada| P[Push] --> B
```

Cada celular manda su ubicación y recibe la del otro. Con las dos calcula hacia dónde apuntar. El servidor guarda a la
pareja en un archivo.

- `api/internal/pair`: la pareja, la clave y el archivo
- `api/internal/server`: HTTP y WebSocket
- `api/internal/push`: notificaciones
- `web/src`: pantallas, sensores y conexión
- `web/src/scene`: el dibujo

## Entrar

`POST /api/join` recibe `name`, `key`, `look` (`short` o `long`) y devuelve un token. Si ya hay dos personas responde
409 con sus nombres, y `replace` dice a cuál reemplazar. Con 20 claves malas se bloquea 15 minutos.

## Mensajes

Van por `/api/ws`. El primero es `hello`, con el token.

| El celular manda | |
|---|---|
| `location` | Su ubicación |
| `hide` | Que borren su ubicación |
| `miss`, `ask` | «Te extraño», «¿Dónde estás?» |
| `push` | A dónde mandarle notificaciones |
| `leave` | Que deja su lugar |

| El servidor manda | |
|---|---|
| `state` | Cómo está la otra persona |
| `nudge` | Un `miss` o un `ask` que le mandaron |
| `delivered` | Si el suyo llegó: `screen`, `push` o `nowhere` |
| `lostPlace` | Que perdió su lugar y debe entrar de nuevo |

Al esconder la app, el celular se desconecta. Así el servidor sabe que debe mandar una notificación.

## Límites

- Con la app cerrada no se actualiza la ubicación.
- El celular usa el norte magnético, así que puede desviarse unos grados según el lugar.
- Brave bloquea los sensores de movimiento y el corazón no gira. Se permiten en la configuración de sitios.
