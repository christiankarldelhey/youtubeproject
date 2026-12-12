import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dryRun = process.argv.includes('--dry-run');
const skipTranslation = process.argv.includes('--skip-translation') || process.env.SKIP_TRANSLATION === '1';

const steps = [
  {
    name: 'scrape',
    label: 'Actualizar EURES y alquileres de FINN',
    command: process.execPath,
    args: [path.join(ROOT, 'scripts/scrape-norsk.mjs')],
  },
  {
    name: 'finn-jobs',
    label: 'Actualizar y sincronizar empleos de FINN',
    command: process.execPath,
    args: [path.join(ROOT, 'scripts/import-finn-job-filter.mjs')],
  },
  {
    name: 'cleanup',
    label: 'Eliminar listings expirados y traducciones obsoletas',
    command: process.execPath,
    args: [path.join(ROOT, 'scripts/clean-expired-listings.mjs')],
  },
  {
    name: 'translate',
    label: 'Traducir y categorizar listings nuevos o modificados',
    command: process.execPath,
    args: [path.join(ROOT, 'scripts/translate-listings.mjs')],
    skip: skipTranslation,
  },
  {
    name: 'validate',
    label: 'Validar integridad de datos y traducciones',
    command: process.execPath,
    args: [path.join(ROOT, 'scripts/validate-data.mjs')],
  },
];

function runStep(step) {
  return new Promise((resolve, reject) => {
    const child = spawn(step.command, step.args, {
      cwd: ROOT,
      env: process.env,
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('close', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(signal ? `${step.name} terminó por señal ${signal}` : `${step.name} falló con código ${code}`));
    });
  });
}

const startedAt = Date.now();
console.log(`[update] Norsk listings update started at ${new Date().toISOString()}`);
if (dryRun) console.log('[update] dry run: no se ejecutarán comandos');

const results = [];
try {
  for (const step of steps.filter((entry) => !entry.skip)) {
    console.log(`\n[update] ▶ ${step.label}`);
    const stepStartedAt = Date.now();
    if (!dryRun) await runStep(step);
    const durationSeconds = Math.round((Date.now() - stepStartedAt) / 1000);
    results.push({ name: step.name, durationSeconds });
    console.log(`[update] ✔ ${step.name} completado en ${durationSeconds}s${dryRun ? ' (dry run)' : ''}`);
  }

  const totalSeconds = Math.round((Date.now() - startedAt) / 1000);
  console.log(`\n[update] actualización completada en ${totalSeconds}s`);
  console.log(`[update] resumen: ${results.map((result) => `${result.name}=${result.durationSeconds}s`).join(', ')}`);
  if (skipTranslation) console.log('[update] aviso: traducción omitida explícitamente');
} catch (error) {
  console.error(`\n[update] actualización detenida: ${error.message || error}`);
  process.exit(1);
}
