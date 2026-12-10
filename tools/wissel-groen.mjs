// Lanceerwissel is alleen groen als de Play-link 200 geeft en nergens meer "bèta" staat (zichtbare tekst, titels, JSON-LD, faq.json, alle talen).
// Gebruik: node tools/wissel-groen.mjs [sitemap]. Exit 1 bij rood. Elke controle zegt hoeveel hij bekeek.
import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2] || '.';
const PLAY = 'https://play.google.com/store/apps/details?id=com.fabe.app';
const regels = [];
let rood = 0;
const ok = (naam, goed, bewijs) => { if (!goed) rood = 1; regels.push(`${goed ? 'OK  ' : 'FOUT'} | ${naam} | ${bewijs}`); };

const bestanden = [];
(function loop(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.') || ['node_modules', 'tools', '_bron', 'img'].includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) loop(p); else if (/\.(html|json)$/.test(e.name)) bestanden.push(p);
  }
})(root);

// "bèta", "bêta", "beta" als los woord; "beta-feedback" (functienaam in een URL) en "betalen" tellen niet.
const BETA = /(?<![\w\/-])b[eèêé]ta(?![\w-])/i;
const treffers = [];
for (const f of bestanden) {
  const t = fs.readFileSync(f, 'utf8');
  t.split(/\r?\n/).forEach((l, i) => { const m = l.replace(/https?:\/\/\S+/g, '').match(BETA); if (m) treffers.push(`${path.relative(root, f)}:${i + 1}`); });
}
ok('nergens meer bèta', bestanden.length > 0 && treffers.length === 0, `${bestanden.length} bestanden bekeken${treffers.length ? '; nog bèta in ' + treffers.join(', ') : ''}`);

const marker = bestanden.filter(f => fs.readFileSync(f, 'utf8').includes('[LANCEERDATUM]')).map(f => path.relative(root, f));
ok('voorwaarden dragen een echte datum', bestanden.length > 0 && marker.length === 0, marker.length ? 'nog [LANCEERDATUM] in ' + marker.join(', ') : `${bestanden.length} bestanden bekeken`);

const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const naarPlay = index.split(PLAY).length - 1;
ok('hoofdknoppen wijzen naar Play', naarPlay >= 3, `${naarPlay} knoppen met de Play-link (verwacht >= 3)`);

try {
  const r = await fetch(PLAY, { redirect: 'follow' });
  ok('Play-link geeft 200', r.status === 200, `HTTP ${r.status} voor ${PLAY}`);
} catch (e) { ok('Play-link geeft 200', false, String(e)); }

console.log(regels.join('\n'));
console.log(rood ? 'WISSEL: ROOD' : 'WISSEL: GROEN');
process.exitCode = rood;
