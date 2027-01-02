# Ponerla en línea

## Probarla antes

**Con un Android por USB**, sin subir nada: `bun run dev`, `adb reverse tcp:3200 tcp:3200` y abrir `localhost:3200` en
el celular. La clave es «desarrollo».

**En Render**, para probar desde cualquier celular:

1. New, Web Service, este repo. Runtime Docker, plan Free.
2. Variables: `PAIR_KEY` y `PUBLIC_URL`, con la dirección `https://….onrender.com` que da Render.

El plan gratis borra el archivo con cada despliegue y al dormirse, tras 15 minutos sin uso: los dos entran de nuevo.

Una computadora sirve de segundo celular. En Chrome: DevTools, More tools, Sensors, Location. No tiene brújula, así que
en ella el norte queda arriba.

## Producción, en Dokploy

1. Un servicio Compose con este repo, rama `main` y Compose Path `./compose.yaml`.
2. En Environment:

   ```sh
   PUBLIC_URL=https://yonder.<ip-del-servidor>.sslip.io
   PAIR_KEY=     # la clave de los dos, de 8 caracteres o más
   ```

3. En Domains: servicio `yonder`, puerto `3200`, el host de `PUBLIC_URL` y HTTPS con Let's Encrypt.
4. Deploy, y abrir `PUBLIC_URL` en los dos celulares.

Sin HTTPS no hay ubicación, brújula ni avisos. Cambiar `PAIR_KEY` no saca a quien ya entró.
El volumen `data` guarda la pareja y las llaves de los avisos: si se borra, los dos entran de nuevo.
