// Hand-in program for When the Mountain Calls — Nine Regions, One Pack, No Free Steps.
// Node 22, standard library only. It copies game/ and screenshots/ beside this file
// into /output (or $MAKEFUN_OUTPUT_DIR for a local run) and writes dossier.json with
// the vendored make.fun game library, unchanged, exactly as the gate rebuilds it.
// Before copying it checks the caps the gate enforces, so a local run fails loudly
// with the reason instead of handing in an entry that is never judged.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function checkShots(): string[] {
  const problems: string[] = [];
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) return ['screenshots/ is missing (3 or 4 PNG/JPEG renders of the game)'];
  const shots = readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
    problems.push(`screenshots/ holds ${shots.length} files (needs 3 to ${CAPS.screenshots.max})`);
  }
  for (const name of shots) {
    const bytes = statSync(join(dir, name)).size;
    if (bytes > CAPS.screenshots.max_bytes) problems.push(`screenshots/${name} is ${bytes} bytes (max ${CAPS.screenshots.max_bytes})`);
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
  }
  return problems;
}

const problems = checkShots();
if (!existsSync(join(here, 'game', 'index.html'))) problems.push('game/index.html is missing');
if (problems.length > 0) {
  console.error('main.ts: not handing in:\n  ' + problems.join('\n  '));
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
  console.log('dossier written to', out);
} catch (err) {
  if (err instanceof DossierError) console.error('main.ts: dossier refused:', err.message);
  else throw err;
  process.exitCode = 1;
}
