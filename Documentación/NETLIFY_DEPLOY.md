# Despliegue en Netlify

## Configuración del sitio

La configuración principal ya está versionada en [`netlify.toml`](../netlify.toml):

- **Branch:** `main`
- **Base directory:** dejar vacío
- **Build command:** *(vacío — sitio estático sin compilación)*
- **Publish directory:** `src/public`

En `netlify.toml` además se definen:

- Rewrite limpio de `/policy` a `/policy.html` (`status = 200`) manteniendo intactos los parámetros `?id=...`.
- Cabeceras de seguridad HTTP (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).

> **Nota sobre redirecciones:** No se configura una regla catch-all `/* -> /index.html` (`status = 200`), ya que devolvería HTML con código `200` ante archivos `.md` o `.json` inexistentes e impediría que el lector detecte correctamente errores `404`.

> **Nota sobre servidor local:** `serve.json` se mantiene en la raíz del repositorio (fuera de `src/public/`) para evitar publicarlo como archivo estático en Netlify.

Si Netlify te muestra una ruta duplicada como `src/public/src/public`, revisa el campo *Base directory* en la UI del panel: debe permanecer vacío.

## Flujo de publicación

1. Actualizar o agregar la política en `src/public/politicas/`.
2. Registrar la política en `src/public/policies.json` (si es nueva).
3. Firmar el archivo actualizado con `npm run sign-policy`.
4. Ejecutar `npm test` para validar todas las firmas y el manifiesto.
5. Probar localmente con `npm run dev` (`http://localhost:3000`).
6. Confirmar cambios y hacer `git push` a `main` para que Netlify despliegue automáticamente.

## Verificación previa recomendada

```bash
npm run sign-policy -- --file src/public/politicas/privacy_es_googleplay.md
npm run verify-policy -- --file src/public/politicas/privacy_es_googleplay.md
npm test
```

## Validaciones de seguridad

- `keys/private-key.pem` nunca debe publicarse ni subirse al repositorio.
- `keys/public-key.pem` debe permanecer disponible en el repositorio para validación de integridad.
- No desplegar cambios en políticas sin su `.md.sig.json` vigente ni con fallos en `npm test`.

## Checklist post-despliegue

- Confirmar que la página principal carga las 6 políticas y muestra la fecha de última actualización.
- Probar búsqueda y filtros (`Web App`, `Google Play`, `Microsoft Store`, `Español`, `English`).
- Abrir al menos una política mediante `/policy.html?id=privacy_es_pemtree` y `/policy?id=privacy_es_pemtree` y comprobar el índice lateral y las tablas.
- Confirmar que el modal de contacto funciona desde el inicio y desde el lector.
