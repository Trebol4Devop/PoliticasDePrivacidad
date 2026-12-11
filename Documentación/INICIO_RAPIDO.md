# Inicio Rápido

Guía operativa para poner en marcha, verificar y actualizar el Centro de Políticas de Privacidad.

## 1. Requisitos e instalación

El proyecto no requiere dependencias externas en `package.json` (solo utiliza módulos nativos de Node.js para los scripts y `npx serve` bajo demanda para el servidor local).

Si deseas verificar el estado del proyecto de inmediato:

```bash
npm test
```

*(Opcional)* Puedes ejecutar `npm install` si en el futuro se añaden herramientas de desarrollo.

## 2. Claves criptográficas (solo primera vez)

El repositorio **ya incluye** `keys/public-key.pem` para verificar las políticas existentes.

- **Para revisar o levantar el sitio:** no necesitas generar claves.
- **Para firmar políticas:** coloca tu `keys/private-key.pem` correspondiente en `keys/` (nunca la subas a Git).
- **Solo si estás iniciando desde cero o realizando una rotación completa de claves:**

```bash
npm run generate-keys -- --force
```

> **Advertencia:** El script bloquea la ejecución si ya existen claves sin `--force`. Rotar el par de claves invalida las firmas existentes hasta que vuelvas a firmar todos los archivos `.md`.

## 3. Editar o crear políticas

Ubicación de los documentos Markdown:

- `src/public/politicas/*.md` (convención recomendada: `privacy_<idioma>_<plataforma>.md`, por ejemplo `privacy_es_googleplay.md`).

Si agregas una política nueva, regístrala también en `src/public/policies.json` con `id`, `name` y `file`.

## 4. Firmar y verificar

Para firmar un documento modificado o nuevo (requiere `keys/private-key.pem`):

```bash
npm run sign-policy -- --file src/public/politicas/privacy_es_googleplay.md
```

Este comando genera o actualiza `<archivo>.md.sig.json`, registra la acción en la parte superior de `AUDIT.md` y sincroniza los metadatos de firma en `src/public/policies.json` si la política ya está registrada.

Para verificar una política puntual o toda la suite:

```bash
npm run verify-policy -- --file src/public/politicas/privacy_es_googleplay.md
npm test
```

## 5. Probar localmente

Desde la raíz del proyecto, inicia el servidor estático oficial (usa `serve.json`):

```bash
npm run dev
```

Abre `http://localhost:3000` en tu navegador.

Alternativa usando Python 3 (sin soporte de rewrites de `serve.json`, pero útil para pruebas rápidas):

```bash
cd src/public
python3 -m http.server 8000
```

## 6. Publicar cambios

Antes de confirmar cambios en Git, valida el estado y todas las firmas:

```bash
npm test
git status
git add .
git commit -m "Actualizar políticas de privacidad"
git push
```

## Notas operativas

- `src/public/policies.json` debe mantenerse sincronizado con los archivos de `src/public/politicas/`. `npm test` falla si hay archivos sin registrar, IDs duplicados o hashes desactualizados.
- Cada archivo `.md` debe tener su correspondiente `.md.sig.json`.
- `.gitattributes` desactiva la conversión automática de saltos de línea en `src/public/politicas/*.md`, `*.sig.json` y `keys/*.pem` para que el hash SHA-256 no se rompa entre Windows y Linux.
- El historial cronológico de firmas queda registrado en `AUDIT.md`.
