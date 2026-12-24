// Windvane Valley — make.fun entry hand-in (Node 22, standard library only).
// Copies game/ and screenshots/ to /output (or MAKEFUN_OUTPUT_DIR) and builds
// deterministic /output/dossier.json via vendor/makefun-game.ts.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectory(src: string, dst: string): void {
  if (existsSync(dst)) {
    rmSync(dst, { recursive: true, force: true });
  }
  mkdirSync(dst, { recursive: true });
  if (existsSync(src)) {
    cpSync(src, dst, { recursive: true });
  }
}

mkdirSync(outDir, { recursive: true });
copyDirectory(join(repoRoot, 'game'), join(outDir, 'game'));
copyDirectory(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier generation refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

function verifyOutputSummary(): void {
  if (process.exitCode) return;
  console.log('Windvane Valley: output bundle and dossier.json written successfully.');
}
verifyOutputSummary();
