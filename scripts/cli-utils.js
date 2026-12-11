const fs = require('fs');
const path = require('path');

/**
 * Parsea la ruta de archivo desde argumentos CLI (--file=ruta, --file ruta o posicional).
 */
function parseFileArg(args) {
  let filePath = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '--file') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        return { error: 'Falta la ruta del archivo después de --file.' };
      }
      if (filePath !== null) {
        return { error: 'Se especificó más de un archivo.' };
      }
      filePath = next;
      i++;
      continue;
    }

    if (arg.startsWith('--file=')) {
      const value = arg.slice('--file='.length);
      if (!value) {
        return { error: 'La ruta en --file= no puede estar vacía.' };
      }
      if (filePath !== null) {
        return { error: 'Se especificó más de un archivo.' };
      }
      filePath = value;
      continue;
    }

    if (arg.startsWith('-')) {
      return { error: `Opción desconocida: ${arg}` };
    }

    if (filePath !== null) {
      return { error: `Argumento inesperado: ${arg}` };
    }
    filePath = arg;
  }

  if (!filePath) {
    return { error: 'Especifica el archivo a procesar.' };
  }

  return { filePath };
}

/**
 * Resuelve y valida que la ruta exista y corresponda a un archivo regular.
 */
function resolvePolicyFile(filePath) {
  const fullPath = path.resolve(filePath);
  if (!fs.existsSync(fullPath)) {
    return { error: `El archivo no existe: ${fullPath}` };
  }
  const stat = fs.statSync(fullPath);
  if (!stat.isFile()) {
    return { error: `La ruta no corresponde a un archivo: ${fullPath}` };
  }
  return { fullPath };
}

module.exports = {
  parseFileArg,
  resolvePolicyFile
};
