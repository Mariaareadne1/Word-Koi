// Gives the public pages tidy addresses: /word-koi/under/ and /word-koi/slowfin/.
import { mkdirSync, renameSync } from 'node:fs';
const out = process.argv[2];
for (const [page, folder] of [['under', 'under'], ['paper', 'slowfin']]) {
  mkdirSync(`${out}/${folder}`, { recursive: true });
  renameSync(`${out}/${page}.html`, `${out}/${folder}/index.html`);
}
