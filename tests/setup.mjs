// Testele rulează în Node simplu, fără Electron și fără build: Node scoate singur
// tipurile din .ts. Rămân de rezolvat două lucruri, pe care altfel le face Vite:
// importurile fără extensie și modulul „electron".
import { registerHooks } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Baza de date a testelor stă într-un folder temporar, nu în cel al aplicației.
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'adventshow-test-'));
process.on('exit', () => fs.rmSync(userData, { recursive: true, force: true, maxRetries: 3 }));

const electron = `export const app = {
  getPath: () => ${JSON.stringify(userData)},
  getAppPath: () => ${JSON.stringify(path.join(import.meta.dirname, '..'))},
};`;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'electron') {
      return { url: `data:text/javascript,${encodeURIComponent(electron)}`, shortCircuit: true };
    }
    if (/^\.{1,2}\//.test(specifier) && !path.extname(specifier) && context.parentURL?.endsWith('.ts')) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});
