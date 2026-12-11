#!/usr/bin/env node

/**
 * Script para generar par de claves RSA
 * Uso: npm run generate-keys [-- --force]
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const force = args.includes('--force');

const keysDir = path.join(__dirname, '../keys');
const publicKeyPath = path.join(keysDir, 'public-key.pem');
const privateKeyPath = path.join(keysDir, 'private-key.pem');

const existingKeys = [publicKeyPath, privateKeyPath].filter(p => fs.existsSync(p));
if (existingKeys.length > 0 && !force) {
  console.error('Error: Ya existen claves en la carpeta keys/:');
  for (const keyPath of existingKeys) {
    console.error(`  - ${keyPath}`);
  }
  console.error('\nSobrescribir las claves invalidará TODAS las firmas digitales existentes.');
  console.error('Si deseas rotar el par de claves intencionalmente, ejecuta:');
  console.error('  npm run generate-keys -- --force');
  process.exit(1);
}

if (!fs.existsSync(keysDir)) {
  fs.mkdirSync(keysDir, { recursive: true });
}

console.log('Generando par de claves RSA-4096...');

// Generar par de claves
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 4096,
  publicKeyEncoding: {
    type: 'pkcs1',
    format: 'pem'
  },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem'
  }
});

// Guardar claves
fs.writeFileSync(publicKeyPath, publicKey);
fs.writeFileSync(privateKeyPath, privateKey, { mode: 0o600 }); // Permisos restringidos

console.log('Claves generadas correctamente');
console.log(`Clave publica: ${publicKeyPath}`);
console.log(`Clave privada: ${privateKeyPath}`);
console.log('\nSEGURIDAD:');
console.log('   - La clave privada debe estar protegida');
console.log('   - NUNCA la subas a Git o repositorios publicos');
console.log('   - Guardala en un lugar seguro');
console.log('   - Puedes compartir la clave publica publicamente para verificacion\n');
