#!/usr/bin/env node

/**
 * Script para verificar integridad de archivos firmados
 * Uso: npm run verify-policy -- --file src/public/politicas/privacy_es_googleplay.md
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { parseFileArg, resolvePolicyFile } = require('./cli-utils');

const USAGE = 'Uso: npm run verify-policy -- --file src/public/politicas/privacy_es_googleplay.md';

const parsed = parseFileArg(process.argv.slice(2));
if (parsed.error) {
  console.error(`Error: ${parsed.error}`);
  console.error(USAGE);
  process.exit(1);
}

const resolved = resolvePolicyFile(parsed.filePath);
if (resolved.error) {
  console.error(`Error: ${resolved.error}`);
  process.exit(1);
}

const fullPath = resolved.fullPath;
const signaturePath = fullPath + '.sig.json';

if (!fs.existsSync(signaturePath) || !fs.statSync(signaturePath).isFile()) {
  console.error(`Error: No se encontro la firma: ${signaturePath}`);
  process.exit(1);
}

// Verificar que existe la clave publica
const publicKeyPath = path.join(__dirname, '../keys/public-key.pem');
if (!fs.existsSync(publicKeyPath)) {
  console.error('Error: No se encontro la clave publica');
  process.exit(1);
}

try {
  console.log(`\nVerificando archivo: ${parsed.filePath}`);

  // Leer archivo y firma
  const content = fs.readFileSync(fullPath, 'utf8');
  const metadata = JSON.parse(fs.readFileSync(signaturePath, 'utf8'));
  const publicKey = fs.readFileSync(publicKeyPath, 'utf8');

  if (typeof metadata.hash !== 'string' || !metadata.hash.trim()) {
    throw new Error('El archivo de firma no contiene un hash válido.');
  }
  if (typeof metadata.signature !== 'string' || !metadata.signature.trim()) {
    throw new Error('El archivo de firma no contiene una firma digital válida.');
  }

  const expectedFile = path.basename(fullPath);
  const fileValid = metadata.file === expectedFile;

  // Verificar hash
  const currentHash = crypto.createHash('sha256').update(content).digest('hex');
  const hashValid = currentHash === metadata.hash;

  // Verificar firma
  const verifier = crypto.createVerify('sha256');
  verifier.update(content);
  const signatureValid = verifier.verify(publicKey, metadata.signature, 'hex');

  console.log('\nResultados de Verificacion:');
  console.log(`   Archivo: ${metadata.file}`);
  console.log(`   Timestamp: ${metadata.timestamp}`);
  console.log(`   Algoritmo: ${metadata.algorithm}`);

  console.log('\nValidaciones:');
  console.log(`   ${fileValid ? '+' : '-'} Nombre de archivo: ${fileValid ? 'VALIDO' : `INVALIDO (esperado ${expectedFile})`}`);
  console.log(`   ${hashValid ? '+' : '-'} Hash SHA-256: ${hashValid ? 'VALIDO' : 'INVALIDO'}`);
  console.log(`   ${signatureValid ? '+' : '-'} Firma Digital: ${signatureValid ? 'VALIDA' : 'INVALIDA'}`);

  if (fileValid && hashValid && signatureValid) {
    console.log('\n¡Documento auténtico e íntegro!');
    console.log('   El documento no ha sido alterado desde su firma.\n');
    process.exit(0);
  } else {
    console.log('\n¡Advertencia! El documento o su archivo de firma puede haber sido alterado.\n');
    process.exit(1);
  }
} catch (error) {
  console.error('Error al verificar:', error.message);
  process.exit(1);
}
