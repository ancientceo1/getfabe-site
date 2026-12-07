// Controle: elk getal, e-mailadres en woordgetal (vier) uit de Nederlandse voorwaarden staat even vaak in fr en en.
// Gebruik: node tools/getallen-voorwaarden.mjs [voorwaarden.html]. Exit 1 bij een verschil of als er niets bekeken is.
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2] || 'voorwaarden.html', 'utf8');
const sectie = id => (html.match(new RegExp(String.raw`<section id="${id}"[\s\S]*?</section>`)) || [''])[0];
const WOORD = { nl: { vier: '4' }, fr: { quatre: '4' }, en: { four: '4' } };
function sleutels(id) {
  const s = sectie(id);
  const hrefs = [...s.matchAll(/href="([^"#][^"]*)"/g)].map(m => 'href:' + m[1].replace(/#.*/, ''));
  const tekst = s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
  const getallen = [...tekst.matchAll(/\d+(?:[.,]\d+)*/g)].map(m => m[0].replace(',', '.'));
  const woorden = Object.entries(WOORD[id] || {}).flatMap(([w, n]) => [...tekst.toLowerCase().matchAll(new RegExp(String.raw`\b${w}\b`, 'g'))].map(() => n));
  return [...getallen, ...woorden, ...hrefs].sort();
}
const tel = a => a.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {});
const nl = tel(sleutels('nl'));
const totaal = Object.values(nl).reduce((a, b) => a + b, 0);
let fout = totaal === 0 ? 1 : 0;
for (const taal of ['fr', 'en']) {
  const x = tel(sleutels(taal));
  for (const k of new Set([...Object.keys(nl), ...Object.keys(x)])) {
    // privacy-ankers (#fr/#en) zijn al weggehaald; de enige toegestane afwijking is de verwijzing naar de eigen taalsectie.
    if ((nl[k] || 0) !== (x[k] || 0)) { console.log(`FOUT ${taal}: ${k} nl=${nl[k] || 0} ${taal}=${x[k] || 0}`); fout = 1; }
  }
  console.log(`${taal}: ${Object.keys(nl).length} verschillende sleutels (${totaal} in nl) vergeleken`);
}
console.log(fout ? 'ROOD' : 'GROEN');
process.exit(fout);
