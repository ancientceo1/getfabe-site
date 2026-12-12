// Drie ontwerprichtingen voor de homepage, als losse previewpagina's (niet live).
// Bron blijft index.html: zelfde inhoud, prijzen en script; per richting alleen
// een stijllaag en een paar opbouwwijzigingen.   node _bron/voorstel/maak.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const bron = readFileSync('index.html', 'utf8');
const vervang = (s, a, b) => {
  if (s.split(a).length !== 2) throw new Error(`niet precies één keer: ${a.slice(0, 60)}`);
  return s.replace(a, b);
};
// Prijs staat al in de prijsregel; de feitenrij herhaalde hem twee keer.
const zonderFeitenrij = (s) => s.replace(/\n\s*<dl class="feiten">[\s\S]*?<\/dl>/, '');
// Eén knop in beeld: de vaste knop alleen op smalle schermen.
// Eén goudknop in beeld: de menuknop wordt een rustige omlijnde knop.
const VAST_SMAL = '@media(min-width:721px){.vast{display:none}} nav .btn{background:none;color:var(--text);border:1px solid var(--line)} nav .btn:hover{background:none;border-color:var(--text)}';

const RICHTINGEN = {
  a: {
    titel: 'Richting A: licht werkblad',
    css: `
  :root{--bg:#F5F3EE;--surface:#FFFFFF;--surface-alt:#ECE8DF;--line:#D9D4C8;--text:#1C1C1E;--muted:#55555A;--gold:#8A6414;--gold-hover:#74530F}
  .btn:not(.ghost){background:#B5862A;color:#1C1C1E}
  .btn:not(.ghost):hover{background:#C4943A}
  nav{background:rgba(245,243,238,.94);backdrop-filter:blur(8px)}
  header{border:0}
  section{border:0;padding:96px 0}
  section:nth-of-type(even){background:#ECE8DF}
  h1{font-size:clamp(2.3rem,5vw,3.8rem);letter-spacing:-.02em;max-width:15ch}
  h2{letter-spacing:-.01em}
  .toestel{width:min(340px,100%);background:#1C1C1E;border-color:#1C1C1E;box-shadow:0 24px 60px rgba(28,28,30,.18)}
  .demo{max-width:360px}
  .vb-blok{box-shadow:0 1px 0 #D9D4C8}
  footer{background:#1C1C1E;color:#ADADB0}
  footer a{color:#D7A84A}
  ${VAST_SMAL}`,
    html: zonderFeitenrij,
    uitleg: [
      'Licht en warm (papierwit met goud): onderscheidt zich van de donkere app-schermen, die er nu als echte telefoon uit springen.',
      'Afwisselende vlakken in plaats van dunne lijnen geven elke sectie een eigen ritme; de feitenrij met de dubbele prijs is weg.',
      'Eén goudkleurige knop; de vaste knop alleen op de telefoon. Goud als tekstkleur is donkerder (#8A6414) voor contrast op licht.',
    ],
  },
  b: {
    titel: 'Richting B: donker, rustig en groot',
    css: `
  :root{--bg:#1C1C1E;--surface:#2C2C2F;--line:#3A3A3E}
  header{border:0}
  section{border:0;padding:120px 0}
  section:nth-of-type(odd){background:#232326}
  h1{font-size:clamp(2.4rem,5.4vw,4.2rem);letter-spacing:-.025em;max-width:14ch}
  .hero{padding-top:88px;padding-bottom:104px}
  @media(min-width:900px){.hero{grid-template-columns:1fr 1fr}}
  .toestel{width:min(360px,100%);border-color:#3A3A3E}
  .demo{max-width:380px}
  .vb{align-items:start}
  .vb > :first-child{position:sticky;top:88px}
  .film{max-width:380px;justify-self:center}
  nav .btn{min-height:44px;padding:0 18px}
  ${VAST_SMAL}`,
    html: zonderFeitenrij,
    uitleg: [
      'Blijft bij de huisstijl van de app (#1C1C1E en goud), maar met meer lucht: grotere kop, ruimere secties, vlakken die afwisselen.',
      'Telefoon en filmpje een maat groter, zodat de echte schermen leesbaar zijn; de klus-kaart schuift mee naast de lange factuur.',
      'Minste werk en minste risico: alleen de stijllaag verandert, de opbouw van de pagina blijft gelijk.',
    ],
  },
  c: {
    titel: 'Richting C: eerst wat je krijgt',
    css: `
  header{border:0}
  section{border:0}
  .hero{grid-template-columns:1fr;text-align:center;justify-items:center;padding-top:40px;padding-bottom:28px}
  .demo{display:none}
  .hero-tekst{display:flex;flex-direction:column;align-items:center}
  h1{font-size:clamp(2.1rem,4.4vw,3.2rem);letter-spacing:-.02em;max-width:24ch}
  .kicker{margin-bottom:10px} .lead{margin:12px auto 20px}
  .lead{margin-left:auto;margin-right:auto}
  .cta-row{justify-content:center}
  .strook{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;max-width:960px;margin:8px auto 0;padding:0 24px 88px;list-style:none}
  .strook li{display:flex;flex-direction:column;gap:12px;text-align:center;color:var(--muted);font-size:.95rem}
  .strook img{width:100%;height:auto;border-radius:28px;border:8px solid #161618;background:#161618}
  .strook strong{color:var(--text);display:block}
  @media(max-width:720px){.strook{grid-template-columns:1fr;max-width:340px}}
  #prijs{background:#B5862A;color:#1C1C1E}
  #prijs .sec-lead,#prijs p,#prijs dt,#prijs .muted{color:#2A2A2C}
  #prijs a:not(.btn){color:#1C1C1E;text-decoration:underline}
  #prijs .btn{background:#1C1C1E;color:#EEEEEE}
  ${VAST_SMAL}`,
    html: (s) => {
      s = zonderFeitenrij(s);
      // Interactieve telefoon wordt een strook van drie echte schermen onder de kop (demo verborgen, zijn script blijft heel).
      return vervang(s, '</div></header>', `</div>
<ul class="strook">
  <li><img src="img/vandaag-600.webp" width="600" height="1067" alt="Het scherm Vandaag in FABE met de klussen van de dag." fetchpriority="high"><span><strong>Je dag</strong>klussen, route en wat er nog moet</span></li>
  <li><img src="img/klus-600.webp" width="600" height="1067" alt="Een klus in FABE met uren, materiaal en foto's." loading="lazy"><span><strong>De klus</strong>uren, materiaal, foto's, werkbon</span></li>
  <li><img src="img/betalen-600.webp" width="600" height="1067" alt="Het betaalscherm in FABE met een betaal-QR voor de klant." loading="lazy"><span><strong>Betaald</strong>factuur en betaal-QR ter plekke</span></li>
</ul></header>`);
    },
    uitleg: [
      'De kop staat in het midden met één knop; direct eronder drie echte app-schermen (dag, klus, betaald): wat FABE is, zie je in drie seconden.',
      'De doortiktelefoon vervalt in het openingsblok; minder script, sneller in beeld op de telefoon.',
      'Het prijsblok krijgt een goudvlak als enig kleuraccent op de pagina, zodat de prijs het tweede ankerpunt wordt.',
    ],
  },
};

for (const [code, r] of Object.entries(RICHTINGEN)) {
  let s = r.html(bron);
  s = vervang(s, '<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  s = vervang(s, '</style>', `  /* ${r.titel} */${r.css}\n</style>`);
  writeFileSync(`voorstel-${code}.html`, s);
  console.log(`voorstel-${code}.html: ${r.titel}`);
}
writeFileSync('_bron/voorstel/UITLEG.md', Object.entries(RICHTINGEN).map(([c, r]) => `## ${r.titel} (voorstel-${c}.html)\n${r.uitleg.map((u) => `- ${u}`).join('\n')}\n`).join('\n'));
