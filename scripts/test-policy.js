#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const rootDir = path.join(__dirname, '..');
const policiesDir = path.join(rootDir, 'src/public/politicas');
const verifyScript = path.join(__dirname, 'verify-policy.js');
const manifestPath = path.join(rootDir, 'src/public/policies.json');
const publicKeyPath = path.join(rootDir, 'keys/public-key.pem');

function validateManifest(mdFiles) {
  const errors = [];

  if (!fs.existsSync(manifestPath)) {
    return ['No se encontró src/public/policies.json'];
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (error) {
    return [`src/public/policies.json no es JSON válido: ${error.message}`];
  }

  if (!Array.isArray(manifest.policies) || manifest.policies.length === 0) {
    errors.push('src/public/policies.json debe contener un arreglo "policies" no vacío.');
    return errors;
  }

  const seenIds = new Set();
  const seenFiles = new Set();

  for (const entry of manifest.policies) {
    if (!entry.id || !entry.name || !entry.file) {
      errors.push(`Entrada incompleta en policies.json: ${JSON.stringify(entry)}`);
      continue;
    }

    if (seenIds.has(entry.id)) {
      errors.push(`ID duplicado en policies.json: ${entry.id}`);
    }
    seenIds.add(entry.id);

    if (seenFiles.has(entry.file)) {
      errors.push(`Archivo duplicado en policies.json: ${entry.file}`);
    }
    seenFiles.add(entry.file);

    if (!mdFiles.includes(entry.file)) {
      errors.push(`Archivo declarado en policies.json no existe en politicas/: ${entry.file}`);
      continue;
    }

    const sigPath = path.join(policiesDir, `${entry.file}.sig.json`);
    if (!fs.existsSync(sigPath)) {
      errors.push(`Falta archivo de firma .sig.json para: ${entry.file}`);
      continue;
    }

    try {
      const sig = JSON.parse(fs.readFileSync(sigPath, 'utf8'));
      if (entry.signed !== true) {
        errors.push(`La entrada ${entry.id} no está marcada con "signed": true`);
      }
      if (!entry.signature) {
        errors.push(`Falta el bloque "signature" en policies.json para ${entry.id}`);
      } else {
        if (entry.signature.hash !== sig.hash) {
          errors.push(`Hash en policies.json no coincide con ${entry.file}.sig.json`);
        }
        if (entry.signature.timestamp !== sig.timestamp) {
          errors.push(`Timestamp en policies.json no coincide con ${entry.file}.sig.json`);
        }
        if (entry.signature.algorithm !== sig.algorithm) {
          errors.push(`Algoritmo en policies.json no coincide con ${entry.file}.sig.json`);
        }
      }
    } catch (error) {
      errors.push(`Error leyendo ${entry.file}.sig.json: ${error.message}`);
    }
  }

  for (const mdFile of mdFiles) {
    if (!seenFiles.has(mdFile)) {
      errors.push(`Archivo de política sin registrar en policies.json: ${mdFile}`);
    }
  }

  if (manifest.publicKeyAvailable === true && !fs.existsSync(publicKeyPath)) {
    errors.push('policies.json indica "publicKeyAvailable": true pero falta keys/public-key.pem');
  }

  return errors;
}

if (!fs.existsSync(policiesDir)) {
  console.error(`Error: No existe el directorio de políticas: ${policiesDir}`);
  process.exit(1);
}

const files = fs.readdirSync(policiesDir).filter(f => f.endsWith('.md')).sort();
if (files.length === 0) {
  console.error('Error: No se encontraron archivos .md de políticas para verificar.');
  process.exit(1);
}

let passedCount = 0;
const failedFiles = [];

for (const file of files) {
  const fullPath = path.join(policiesDir, file);
  try {
    console.log(`\nProbando ${file}`);
    execFileSync(process.execPath, [verifyScript, '--file', fullPath], { stdio: 'inherit' });
    passedCount++;
  } catch {
    failedFiles.push(file);
  }
}

console.log('Validando manifiesto src/public/policies.json...');
const manifestErrors = validateManifest(files);

if (manifestErrors.length === 0) {
  console.log('   + Manifiesto policies.json consistente con las políticas y firmas.');
} else {
  for (const err of manifestErrors) {
    console.error(`   - ${err}`);
  }
}

console.log(`\nResumen: ${passedCount}/${files.length} políticas verificadas correctamente.`);

if (failedFiles.length > 0 || manifestErrors.length > 0) {
  if (failedFiles.length > 0) {
    console.error(`Políticas con fallo: ${failedFiles.join(', ')}`);
  }
  process.exit(1);
}
