// Faalt bij ongeldige JSON of een interne href/src die naar niets wijst. Meldt hoeveel hij bekeek; nul = fout.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
const fouten = [];
let links = 0;
let json = 0;
for (const f of files) {
  if (/\.(json|webmanifest)$/.test(f)) {
    json++;
    try { JSON.parse(readFileSync(f, 'utf8')); } catch (e) { fouten.push(`${f}: ${e.message}`); }
  }
  if (!f.endsWith('.html') || f.startsWith('_bron/')) continue;
  const html = readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b([^>]*)>[\s\S]*?<\/script>/g, '<script$1>');
  for (const [, url] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const pad = url.split(/[?#]/)[0];
    if (!pad || /^([a-z]+:|\/\/)/i.test(pad)) continue;
    links++;
    const doel = pad.startsWith('/') ? join('.', pad) : join(dirname(f), pad);
    if (![doel, `${doel}.html`, join(doel, 'index.html')].some((p) => existsSync(p) && /\.\w+$/.test(p))) fouten.push(`${f}: ${url} bestaat niet`);
  }
}
console.log(`bekeken: ${json} json, ${links} interne links; fouten: ${fouten.length}`);
fouten.forEach((x) => console.log(x));
if (!json || !links || fouten.length) process.exit(1);
