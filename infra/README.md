# Desplegar en Dokploy

1. Un servicio Compose con este repo, rama `main` y Compose Path `./infra/compose.yaml`.
2. En Environment:

   ```sh
   PUBLIC_URL=https://yonder.<ip-del-servidor>.sslip.io
   PAIR_KEY=     # la clave de los dos, de 8 caracteres o más
   ```

3. En Domains: servicio `yonder`, puerto `3200`, el host de `PUBLIC_URL` y HTTPS con Let's Encrypt.
4. Deploy, y abrir `PUBLIC_URL` en los dos celulares.

Sin HTTPS no hay ubicación, brújula ni avisos. Cambiar `PAIR_KEY` no saca a quien ya entró.
El volumen `data` guarda la pareja y las llaves de los avisos: si se borra, los dos entran de nuevo.
