# Subirla

Necesita HTTPS; sin eso no hay ubicación, brújula ni notificaciones. Usa dos variables:

- `PAIR_KEY`: la clave de los dos, de 8 caracteres o más. Cambiarla no saca a quien ya entró.
- `PUBLIC_URL`: la dirección de la app, con `https://`. La piden Apple y Google para las notificaciones.

## Dokploy

1. Crear un servicio Compose con este repo, rama `main` y Compose Path `./compose.yaml`.
2. Poner las dos variables en Environment.
3. En Domains: servicio `yonder`, puerto `3200`, HTTPS con Let's Encrypt. Sin dominio propio sirve
   `yonder.<ip>.sslip.io`.
4. Deploy.

La pareja queda guardada en el volumen `data`.

## Render, para probar

Web Service con este repo, Docker, plan Free y las dos variables. El plan gratis borra todo en cada deploy y al dormirse,
así que toca volver a entrar.

## Probar sin subir nada

Con un Android por USB: `bun run dev`, `adb reverse tcp:3200 tcp:3200` y abrir `localhost:3200` en el celular.

La computadora sirve de segundo celular. En Chrome, la ubicación se cambia en DevTools, More tools, Sensors.
