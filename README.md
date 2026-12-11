# Políticas de Privacidad Seguras

Repositorio para publicar y verificar políticas de privacidad en Markdown con firma digital **RSA-SHA256** e interfaz web estática.

## Objetivo

Mantener políticas públicas verificables, con integridad criptográfica comprobable, historial de auditoría trazable y un flujo operativo simple para su actualización y despliegue.

## Políticas publicadas

- **PEMTREE (Web App):** Español (`privacy_es_pemtree`) e Inglés (`privacy_en_pemtree`)
- **SAMNU (Google Play):** Español (`privacy_es_googleplay`) e Inglés (`privacy_en_googleplay`)
- **SAMNU (Microsoft Store):** Español (`privacy_es_microsoftstore`) e Inglés (`privacy_en_microsoftstore`)

## Estructura del proyecto

```text
.
├── Documentación/
│   ├── INICIO_RAPIDO.md
│   └── NETLIFY_DEPLOY.md
├── keys/
│   ├── public-key.pem          # Clave pública versionada para verificación
│   └── private-key.pem         # Solo local (excluida por .gitignore)
├── scripts/
│   ├── cli-utils.js            # Utilidades compartidas de argumentos CLI
│   ├── generate-keys.js        # Generación de par RSA-4096
│   ├── sign-policy.js          # Firma SHA-256 + actualización de AUDIT.md y policies.json
│   ├── verify-policy.js        # Verificación individual de integridad y firma
│   └── test-policy.js          # Suite completa (firmas + consistencia de policies.json)
├── src/
│   └── public/                 # Carpeta publicada en Netlify y servida localmente
│       ├── index.html          # Catálogo con búsqueda y filtros
│       ├── policy.html         # Lector de documentos con índice lateral
│       ├── policies.json       # Manifiesto oficial de políticas y firmas
│       ├── assets/             # Logotipos e iconos
│       ├── css/
│       │   ├── styles.css
│       │   └── policy.css
│       ├── js/
│       │   ├── main.js
│       │   └── policy.js
│       └── politicas/
│           ├── *.md
│           └── *.md.sig.json
├── .gitattributes              # Preserva saltos de línea exactos en archivos firmados
├── .gitignore
├── AUDIT.md                    # Registro cronológico de firmas
├── config.example.json         # Referencia de rutas y parámetros del proyecto
├── LICENSE
├── netlify.toml                # Configuración de publicación, rewrites y cabeceras HTTP
├── package.json
└── serve.json                  # Configuración local para npx serve (no se publica)
```

## Requisitos

- Node.js 18+ (probado con Node.js 22) y npm
- Python 3 (opcional, solo como alternativa sin `npx serve` para vista previa local)

## Comandos

```bash
# Levantar servidor de desarrollo local (http://localhost:3000)
npm run dev
# o equivalentemente:
npm start

# Verificar todas las políticas, firmas y consistencia de src/public/policies.json
npm test

# Firmar una política específica (requiere keys/private-key.pem local)
npm run sign-policy -- --file src/public/politicas/privacy_es_googleplay.md

# Verificar una política específica
npm run verify-policy -- --file src/public/politicas/privacy_es_googleplay.md

# Generar par de claves RSA-4096 (solo primera configuración; usar --force para rotar)
npm run generate-keys
```

> **Importante:** No ejecutes `npm run generate-keys -- --force` salvo que quieras rotar claves intencionalmente, ya que invalidará todas las firmas `.sig.json` anteriores hasta volver a firmar cada documento.

## Ejecución local

Desde la raíz del repositorio:

```bash
npm run dev
```

Luego abre `http://localhost:3000` en tu navegador. El comando utiliza `serve.json` para servir `src/public` y habilitar también la ruta `/policy`.

Como alternativa rápida con Python 3:

```bash
cd src/public
python3 -m http.server 8000
```

## Flujo recomendado para actualizar políticas

1. Editar o crear la política en `src/public/politicas/` siguiendo la convención `privacy_<idioma>_<plataforma>.md`.
2. Si es un documento nuevo, agregar su entrada en `src/public/policies.json` (`id`, `name`, `file`).
3. Firmar el documento con `npm run sign-policy -- --file src/public/politicas/<archivo>.md` (actualiza `.sig.json`, `AUDIT.md` y los metadatos de firma en `src/public/policies.json`).
4. Ejecutar `npm test` para comprobar todas las firmas y la coherencia del manifiesto.
5. Levantar con `npm run dev` y revisar visualmente la tarjeta y el lector en el navegador.
6. Confirmar los cambios y publicar. `.gitattributes` evita conversiones automáticas de fin de línea (`CRLF`/`LF`) que alterarían el hash SHA-256.

## Seguridad

- Nunca subir `keys/private-key.pem` al repositorio (bloqueado en `.gitignore`).
- Mantener `keys/public-key.pem` versionada para que cualquier persona o CI pueda verificar las firmas.
- No desplegar cambios en archivos `.md` sin su `.md.sig.json` y `policies.json` actualizados y validados con `npm test`.

## Documentación adicional

- Guía paso a paso: [Documentación/INICIO_RAPIDO.md](Documentación/INICIO_RAPIDO.md)
- Despliegue en Netlify: [Documentación/NETLIFY_DEPLOY.md](Documentación/NETLIFY_DEPLOY.md)
