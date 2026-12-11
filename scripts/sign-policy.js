#!/usr/bin/env node

/**
 * Script para firmar archivos de política
 * Uso: npm run sign-policy -- --file src/public/politicas/privacy_es_googleplay.md
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { parseFileArg, resolvePolicyFile } = require('./cli-utils');

const USAGE = 'Uso: npm run sign-policy -- --file src/public/politicas/privacy_es_googleplay.md';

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

// Verificar que existe la clave privada
const privateKeyPath = path.join(__dirname, '../keys/private-key.pem');
if (!fs.existsSync(privateKeyPath)) {
  console.error('Error: No se encontro la clave privada');
  console.error('Ejecuta primero: npm run generate-keys');
  process.exit(1);
}

/**
 * Mantiene el encabezado principal al inicio de AUDIT.md e inserta la nueva entrada arriba.
 */
function prependAuditEntry(auditPath, auditEntry) {
  const header = '# Registro de Auditoría\n\n';
  let body = '';

  if (fs.existsSync(auditPath)) {
    const raw = fs.readFileSync(auditPath, 'utf8');
    body = raw
      .replace(/^#\s*Registro de Auditor[ií]a\s*$/gm, '')
      .trim();
    if (body) {
      body += '\n';
    }
  }

  fs.writeFileSync(auditPath, header + auditEntry + body, 'utf8');
}

/**
 * Sincroniza los metadatos de firma en src/public/policies.json si el archivo ya está registrado.
 */
function updatePoliciesManifest(fileName, metadata) {
  const manifestPath = path.join(__dirname, '../src/public/policies.json');
  if (!fs.existsSync(manifestPath)) {
    return;
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const policies = Array.isArray(manifest.policies) ? manifest.policies : [];
  const entry = policies.find(p => p.file === fileName);

  if (!entry) {
    console.warn(`Aviso: "${fileName}" no está registrado en src/public/policies.json. Recuerda agregar su entrada en el manifiesto.`);
    return;
  }

  entry.signed = true;
  entry.signature = {
    timestamp: metadata.timestamp,
    hash: metadata.hash,
    algorithm: metadata.algorithm
  };
  manifest.generatedAt = metadata.timestamp;
  manifest.publicKeyAvailable = fs.existsSync(path.join(__dirname, '../keys/public-key.pem'));

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`Manifiesto actualizado: ${manifestPath}`);
}

try {
  console.log(`\nFirmando archivo: ${parsed.filePath}`);

  // Leer archivo preservando sus bytes exactos
  const content = fs.readFileSync(fullPath, 'utf8');
  const privateKey = fs.readFileSync(privateKeyPath, 'utf8');

  // Crear firma
  const signer = crypto.createSign('sha256');
  signer.update(content);
  const signature = signer.sign(privateKey, 'hex');

  // Calcular hash
  const hash = crypto.createHash('sha256').update(content).digest('hex');

  // Crear metadatos
  const fileName = path.basename(fullPath);
  const metadata = {
    file: fileName,
    timestamp: new Date().toISOString(),
    hash: hash,
    signature: signature,
    algorithm: 'RSA-SHA256'
  };

  // Guardar firma
  const signatureFile = fullPath + '.sig.json';
  fs.writeFileSync(signatureFile, JSON.stringify(metadata, null, 2));

  console.log('Archivo firmado correctamente');
  console.log(`Original: ${fullPath}`);
  console.log(`Firma: ${signatureFile}`);
  console.log(`Hash SHA-256: ${hash}`);
  console.log(`Timestamp: ${metadata.timestamp}\n`);

  // Crear entrada en audit log
  const auditPath = path.join(__dirname, '../AUDIT.md');
  const auditEntry = `## ${metadata.timestamp}
- **Archivo**: ${fileName}
- **Hash**: \`${hash}\`
- **Accion**: Documento firmado
- **Algoritmo**: RSA-SHA256

`;
  prependAuditEntry(auditPath, auditEntry);
  console.log('Entrada de auditoria registrada');

  updatePoliciesManifest(fileName, metadata);
  console.log('');
} catch (error) {
  console.error('Error al firmar:', error.message);
  process.exit(1);
}
