# yonder

> _But, soft! what light through yonder window breaks?_
> _It is the east, and Juliet is the sun._
>
> Romeo and Juliet, acto II, escena II

Una brújula para dos personas. No apunta al norte: apunta a la otra, esté donde esté.

Cuando una la está mirando, en la pantalla de la otra sale humo de la casita.

## Si el corazón no gira

El navegador puede estar bloqueando los sensores de movimiento. Brave lo hace siempre: se permiten en Configuración,
Privacidad y seguridad, Configuración de sitios y Shields, Sensores de movimiento. En Chrome suelen venir permitidos.

## Levantarla

Requiere Go 1.27 y Bun 1.4.

```sh
bun install
bun run dev      # localhost:3200, con la clave «desarrollo»
```

| Comando         | Qué hace                                             |
| --------------- | ---------------------------------------------------- |
| `bun run build` | Un solo binario en `dist/yonder`, con la web adentro |
| `bun run check` | Formato, lint, tipos y pruebas                       |
| `bun run fmt`   | Formatea todo                                        |

[Cómo funciona](docs/architecture.md) · [Ponerla en línea](docs/deploy.md) · [Decisiones](docs/decisions.md) · [Convenciones](docs/conventions.md)
