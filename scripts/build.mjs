import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const publicFiles = [
  'index.html',
  'styles.css',
  'assets/audio',
  'assets/rules',
  'src/footsteps.mjs',
  'src/orders.mjs',
  'src/print.mjs',
  'src/proof-play.mjs',
  'src/proof-solver.mjs',
  'src/proof-text.mjs',
  'src/proof-view.mjs',
  'src/proof-worker.mjs',
];

await rm(output, { recursive: true, force: true });
for (const path of publicFiles) {
  await cp(fileURLToPath(new URL(path, root)), fileURLToPath(new URL(path, output)), { recursive: true });
}
