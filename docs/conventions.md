# Convenciones

## Idioma

| Qué | Idioma |
|---|---|
| Código, archivos, ramas y commits | Inglés |
| Comentarios, docs, errores del servidor y descripciones de pruebas | Español |
| Textos de la app | Los dos, en `web/src/texts.ts` |

Archivos en minúsculas y con guiones. Un booleano se lee como pregunta: `isOnline`.

## Código

- Primero se lee, después se admira: gana la versión simple y corta que se entiende a la primera.
- El nombre explica. Una función dice qué hace, una variable qué guarda y una constante qué significa el número.
- Sin abreviaturas, salvo las de Go: el receptor de un método y lo que vive pocas líneas.
- Una función hace una cosa. Si necesita un comentario para separar sus partes, son varias funciones.
- Nada para después: ni opciones, ni capas, ni código que hoy nadie usa.

## Go

- Un paquete, un tema, dentro de `internal/`.
- Un error se devuelve o se registra, nunca las dos cosas.
- La interfaz la declara quien la usa.
- Cada goroutine tiene claro quién la termina. Un mutex dice qué campos protege, y con él tomado no se usa la red.

## TypeScript

- Sin framework: Canvas para el dibujo, HTML para pantallas y formularios.
- Sin `any` ni `!`. `as`, solo donde el compilador no puede saber.
- `web/src/geo.ts` es puro. Los sensores y la red quedan fuera, para poder probarlo.

## Pixel art

- Cada píxel del dibujo ocupa un número entero de píxeles de la pantalla.
- Los colores salen de los tokens de `web/src/styles.css`, también en el Canvas. Cada uno tiene su valor claro y oscuro.
- Un dibujo se gira recalculando sus píxeles, nunca con `rotate()`.
- Los números se leen sin dudar: un 5 no puede parecer un 8.
- `prefers-reduced-motion` apaga lo que no informa.

## Comentarios y pruebas

Un comentario solo dice un porqué que sorprende, en una línea. Si explica qué hace el código, se cambia el nombre.
Una prueba se queda si protege una regla o un cálculo que puede romperse sin que se note.
Brújula, GPS y avisos se prueban en la calle, con dos celulares.

## Commits

`type(scope): subject`, en minúscula y hasta 72 caracteres. Tipos: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.
Scope: `api`, `web` o ninguno. Sin atribución de IA.

## Docs

Cortos, sin emojis ni introducciones. Un tema, un archivo. Lo que no se comprobó se dice: «sin verificar».
