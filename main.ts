// BRAMBLELIGHT entry builder: copies the game + screenshots into the
// output directory and writes dossier.json via the vendored kit helper.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Grading runs with cwd=/ (not the entry folder), so resolve the game and
// screenshots relative to this file's own location, never the cwd.
const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
const dossier = buildDossier(out, {
  text_max_bytes: 1024 * 1024,
  screenshots: { max: 8, max_bytes: 256 * 1024 },
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('dossier.json written:', dossier.length, 'bytes ->', out);
