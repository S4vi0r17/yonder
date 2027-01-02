# Convenciones

## Código

- Que se entienda a la primera. Entre dos versiones, la más simple.
- Nombres que expliquen, sin abreviar. En Go valen las cortas de siempre, como el receptor.
- Cada archivo y cada función hacen una sola cosa, la que dice su nombre.
- No se escribe código «por si acaso».
- El código se explica solo. Un comentario va con `//`, en una línea, y solo si cuenta algo que el código no puede decir.
- Sin JSDoc ni encabezados de archivo.
- Tests solo si cuidan una regla o un cálculo importante.

Código, archivos y commits van en inglés. Comentarios y docs, en español. Los textos de la app van en los dos idiomas,
en `web/src/texts.ts`.

## Go

- Un error se devuelve o se registra, no las dos cosas.
- Con un mutex tomado no se usa la red.

## Web

- Sin framework. Canvas para dibujar, HTML para lo demás.
- Sin `any` ni `!`.
- Los colores salen de `web/src/styles.css`, también en el Canvas, y cada uno tiene versión clara y oscura.
- Cada píxel del dibujo ocupa un número entero de píxeles de pantalla. Para girar algo se recalcula, sin `rotate()`.
- Con `prefers-reduced-motion` se apagan las animaciones de adorno.

## Commits

`type(scope): subject`, en minúscula, máximo 72 caracteres y sin atribución de IA.
Tipos: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`. Scope: `api`, `web` o nada.

## Docs

Cortos y al grano. Si algo no se probó, se dice.
