// SPDX-License-Identifier: MIT
// Deterministic, offline artifact handoff. All paths derive from this file, never cwd.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';
const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(output, { recursive: true });
for (const name of ['game', 'screenshots']) {
  cpSync(join(root, name), join(output, name), { recursive: true });
}
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
