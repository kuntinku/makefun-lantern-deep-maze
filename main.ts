// main.ts — Lantern Deep's hand-in entrypoint. It copies game/ and
// screenshots/ into the output directory (/output in the grader,
// $MAKEFUN_OUTPUT_DIR locally) and writes dossier.json with the kit's
// buildDossier library, used exactly as shipped in vendor/.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition, mirrored so a local run refuses
// exactly what the grader would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  for (const part of ['game', 'screenshots']) {
    const from = join(repoRoot, part);
    if (!existsSync(from)) throw new Error(`${part}/ is missing from the repository`);
    cpSync(from, join(outDir, part), { recursive: true });
  }
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`Lantern Deep handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outDir}`);
}

mkdirSync(outDir, { recursive: true });
try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) console.error(`dossier refused: ${err.message}`);
  else console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
