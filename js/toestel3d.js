// FABE: de telefoon in de hero als echt 3D-model. WebGL2, geen bibliotheek, geen verzoek naar buiten.
// Het model wordt hier in code opgebouwd (afgeronde behuizing, glas, knoppen, camera-eiland, FABE-merk op de rug);
// het scherm toont de echte app-afdrukken die al in de pagina staan.
//
// Zuinig: er wordt alleen getekend als er iets beweegt (slepen, uitveren, stap wisselen). Staat de telefoon
// stil, dan staat ook de tekenlus stil; scrollen over de pagina tekent niets opnieuw.

const HW = 1, HH = 1.7135, HT = 0.112, HOEK = 0.303, RAND = 0.036;   // halve breedte/hoogte/dikte, hoekstraal, afronding van de rand
const SW = 0.917, SH = SW * 16 / 9, SHOEK = 0.222;                    // scherm: halve breedte/hoogte, hoekstraal
const OOG = 8.2;                                                      // afstand van de camera in modeleenheden
const EIL = [0.50, 0.96, 0.245, 0.50, 0.046];                         // camera-eiland op de rug: midden x/y, halve breedte/hoogte, hoogte
const GR = Math.PI / 180;

/* ---------- Model ---------- */
function bouwModel() {
  const v = [], idx = [];   // per punt: x y z, nx ny nz, deel
  const ZELF = { p: (x, y, z) => [x, y, z], n: (x, y, z) => [x, y, z] };
  // Afgeronde rechthoek als lijn van punten met de normaal naar buiten.
  const omtrek = (hw, hh, r, n) => {
    const uit = [], c = [[hw - r, hh - r], [r - hw, hh - r], [r - hw, r - hh], [hw - r, r - hh]];
    for (let k = 0; k < 4; k++) for (let i = 0; i <= n; i++) {
      const a = (k + i / n) * Math.PI / 2, cx = Math.cos(a), sy = Math.sin(a);
      uit.push([c[k][0] + r * cx, c[k][1] + r * sy, cx, sy]);
    }
    return uit;
  };
  // Mantel: de omtrek uitgetrokken langs een profiel [afstand naar buiten, z, normaal-buiten, normaal-z].
  const mantel = (om, prof, deel, T) => {
    const n = om.length, m = prof.length, basis = v.length / 7;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const [x, y, nx, ny] = om[i], [d, z, nd, nz] = prof[j];
      v.push(...T.p(x + nx * d, y + ny * d, z), ...T.n(nx * nd, ny * nd, nz), deel);
    }
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      for (let j = 0; j < m - 1; j++) { const a = basis + i * m + j, b = basis + i2 * m + j; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  };
  // Plat vlak binnen de omtrek, als waaier vanuit het midden.
  const vlak = (om, z, nz, deel, T) => {
    const basis = v.length / 7, N = T.n(0, 0, nz);
    v.push(...T.p(0, 0, z), ...N, deel);
    om.forEach(([x, y]) => v.push(...T.p(x, y, z), ...N, deel));
    for (let i = 0; i < om.length; i++) idx.push(basis, basis + 1 + i, basis + 1 + (i + 1) % om.length);
  };
  const boog = (r, top, stappen, omlaag) => {   // kwartrond van het vlak (z = top) naar de zijkant
    const uit = [];
    for (let j = 0; j <= stappen; j++) {
      const f = j / stappen * Math.PI / 2;
      uit.push(omlaag ? [r * Math.cos(f), -top - r * Math.sin(f) + r, Math.cos(f), -Math.sin(f)] : [r * Math.sin(f), top - r + r * Math.cos(f), Math.sin(f), Math.cos(f)]);
    }
    return uit;
  };

  // Behuizing: voorglas, metalen rand met twee afrondingen, rug.
  const binnen = omtrek(HW - RAND, HH - RAND, HOEK - RAND, 18);
  mantel(binnen, [...boog(RAND, HT, 6, false), ...boog(RAND, HT, 6, true)], 0, ZELF);
  vlak(binnen, HT, 1, 1, ZELF);
  vlak(binnen, -HT, -1, 2, ZELF);

  // Knoppen op de rechterzijkant: volume (boven) en aan/uit (onder).
  const knop = (y, lengte) => {
    const b = 0.034, r = 0.011, uit = 0.02;
    const T = { p: (a, c, w) => [HW - 0.006 + w, y + a, c], n: (a, c, w) => [w, a, c] };
    const om = omtrek(lengte - r, b - r, b - r - 0.001, 6);
    mantel(om, [...boog(r, uit, 4, false), [r, 0, 1, 0]], 3, T);
    vlak(om, uit, 1, 3, T);
  };
  knop(0.74, 0.27);
  knop(0.24, 0.13);

  // Camera-eiland op de rug (linksboven als je de rug bekijkt).
  {
    const [cx, cy, hw, hh, hoog] = EIL, r = 0.016;
    const T = { p: (a, c, w) => [cx + a, cy + c, -HT + 0.004 - w], n: (a, c, w) => [a, c, -w] };
    const om = omtrek(hw - r, hh - r, hw - r - 0.001, 12);
    mantel(om, [...boog(r, hoog, 4, false), [r, 0, 1, 0]], 5, T);
    vlak(om, hoog, 1, 4, T);
  }
  return { punten: new Float32Array(v), driehoeken: new Uint16Array(idx) };
}

/* ---------- Shaders ---------- */
const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aDeel;
uniform mat4 uMVP; uniform mat3 uDraai;
out vec3 vPos; out vec3 vNorM; out vec3 vNor; out vec3 vWer; out float vDeel;
void main(){ vPos = aPos; vNorM = aNor; vNor = uDraai * aNor; vWer = uDraai * aPos; vDeel = aDeel; gl_Position = uMVP * vec4(aPos, 1.); }`;

const FS = `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNorM; in vec3 vNor; in vec3 vWer; in float vDeel;
uniform vec3 uOog; uniform sampler2D uA; uniform sampler2D uB;
uniform float uMeng; uniform float uRicht; uniform float uHint; uniform vec4 uHintVak;
out vec4 kleur;
const vec2 SCH = vec2(${SW.toFixed(4)}, ${SH.toFixed(4)});
const vec3 GOUD = vec3(.745, .408, .060);      // #e0ab45, lineair
const vec3 METAAL = vec3(.60, .535, .455);     // warm, donker titanium

float sdDoos(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sdLijn(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float dek(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }

// De studio om de telefoon: een donkere ruimte met een groot zacht licht linksboven, een gouden strook rechts,
// een neutrale strook links en een warme strook achter. ruw (0..1) maakt de lampen breder en zwakker.
float strook(vec3 d, float waar, float schuin, float br){
  float da = mod(atan(d.x, d.z) - waar - schuin * d.y + 3.14159265, 6.2831853) - 3.14159265, s = .038 * sqrt(br);
  return exp(-da * da / (2. * s * s)) * smoothstep(1., .3, abs(d.y)) / sqrt(br);
}
vec3 studio(vec3 d, float ruw){
  float br = 1. + ruw * 16.;
  vec3 c = mix(vec3(.016, .014, .012), vec3(.075, .07, .064), smoothstep(-1., 1., d.y));
  c += vec3(1., .955, .89) * (2.5 / sqrt(1. + ruw * 7.)) * pow(max(dot(d, normalize(vec3(-.52, .62, .59))), 0.), 16. / (1. + ruw * 7.));
  c += vec3(1., .97, .93) * (.55 / sqrt(1. + ruw * 7.)) * pow(max(dot(d, normalize(vec3(.1, .98, -.15))), 0.), 6. / (1. + ruw * 7.));
  c += vec3(1., .72, .32) * 4.0 * strook(d, 1.125, .42, br);       // goud, rechts
  c += vec3(1., .96, .90) * 3.0 * strook(d, -1.19, -.42, br);      // neutraal, links
  c += vec3(1., .86, .62) * 1.6 * strook(d, 2.86, .2, br * 4.);    // warm, achter
  return c;
}
// Licht dat te fel wordt zacht afvlakken zonder dat de kleur verschuift (goud blijft goud, wordt niet geel-wit).
vec3 zacht(vec3 c){ float m = max(c.r, max(c.g, c.b)); return c * ((1. - exp(-1.25 * m)) / max(m, 1e-4)); }

void main(){
  vec3 N = normalize(vNor), V = normalize(uOog - vWer), R = reflect(-V, N);
  float nv = max(dot(N, V), 0.), fr = pow(1. - nv, 5.);
  int deel = int(vDeel + .5);
  vec3 col;

  if (deel == 1) {
    // Voorkant: zwart glas met het scherm erin.
    vec2 p = vPos.xy, uv = p / SCH * .5 + .5;
    vec3 a = texture(uA, uv + vec2(.06 * uMeng * uRicht, 0.)).rgb;
    vec3 b = texture(uB, uv - vec2(.06 * (1. - uMeng) * uRicht, 0.)).rgb;
    vec3 beeld = mix(a, b, smoothstep(0., 1., uMeng));
    if (uHint > 0.) {
      float dr = abs(sdDoos(p - uHintVak.xy, uHintVak.zw, .07)) - .013;
      beeld = mix(beeld, GOUD * 1.25, uHint * dek(dr));
    }
    col = mix(vec3(.004), beeld, dek(sdDoos(p, SCH, ${SHOEK.toFixed(3)})));
    // Cameragat bovenin, met een lensje.
    vec2 g = p - vec2(0., SCH.y - .118);
    float gat = dek(length(g) - .043);
    col = mix(col, vec3(.003) + vec3(.02, .024, .034) * smoothstep(.03, .0, length(g - vec2(-.008, .008))), gat);
    col += zacht(studio(R, .03) * (.032 + .968 * fr));
  } else if (deel == 2) {
    // Rug: mat zwart glas met het FABE-merk.
    col = vec3(.030, .028, .026) * (.35 + .9 * max(dot(N, normalize(vec3(-.52, .62, .59))), 0.)) + zacht(studio(R, .48) * (.05 + .95 * fr));
    vec2 q = vec2(-vPos.x, vPos.y + .22) / .25;                 // gespiegeld: je kijkt van achteren
    float vak = dek((sdDoos(q, vec2(1.), .444)) * .25);
    float vink = dek((min(sdLijn(q, vec2(-.444, -.056), vec2(-.139, -.361)), sdLijn(q, vec2(-.139, -.361), vec2(.444, .333))) - .125) * .25);
    vec3 goud = zacht((GOUD + (1. - GOUD) * fr) * (studio(R, .26) * 1.15 + .34));
    col = mix(col, mix(goud, vec3(.012, .011, .010), vink), vak);
  } else if (deel == 4) {
    // Camera-eiland: glasplaat met twee lenzen en een flitser.
    vec2 q = vPos.xy - vec2(${EIL[0].toFixed(3)}, ${EIL[1].toFixed(3)});
    col = vec3(.008) + zacht(studio(R, .06) * (.05 + .95 * fr));
    for (int i = 0; i < 2; i++) {
      vec2 c = q - vec2(0., i == 0 ? .235 : -.235);
      float r = length(c);
      vec3 ring = zacht((METAAL + (1. - METAAL) * fr) * studio(R, .22));
      vec3 lens = vec3(.004) + vec3(.03, .04, .07) * smoothstep(.10, .02, length(c - vec2(.03, .035))) + vec3(.5) * dek(length(c - vec2(-.045, .05)) - .011);
      lens = mix(lens, vec3(.02, .02, .022), dek(abs(r - .072) - .006));
      col = mix(col, mix(lens, ring, 1. - dek(r - .128)), dek(r - .158));
    }
    col = mix(col, vec3(.55, .50, .36), dek(length(q) - .034));
  } else {
    // Metaal: rand, knoppen en de zijkant van het eiland.
    vec3 F = METAAL + (1. - METAAL) * fr;
    col = zacht(F * studio(R, deel == 0 ? .30 : .24));
    if (deel == 0) {
      // Antennestreepjes in de rand, en onderin de aansluiting met de luidsprekergaatjes.
      float streep = abs(vNorM.x) > .5 ? abs(abs(vPos.y) - ${(HH - 0.44).toFixed(3)}) : abs(abs(vPos.x) - ${(HW - 0.36).toFixed(3)});
      col = mix(col, vec3(.02, .019, .018) + studio(R, .7) * .05, dek(streep - .011) * step(.5, max(abs(vNorM.x), abs(vNorM.y))));
      if (vNorM.y < -.9) {
        vec2 o = vPos.xz;
        float gaten = sdDoos(o, vec2(.135, .034), .034);
        for (int i = 0; i < 5; i++) gaten = min(gaten, length(o - vec2(.34 + float(i) * .068, 0.)) - .019);
        gaten = min(gaten, length(o - vec2(-.34, 0.)) - .016);
        col = mix(col, vec3(.004), dek(gaten));
      }
    }
  }
  col = max(col, 0.) / max(1., max(col.r, max(col.g, col.b)));
  kleur = vec4(mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - .055, step(.0031308, col)), 1.);
}`;

// Zachte schaduw op de "wand" achter de telefoon: één rechthoek over het hele doek.
const VS_SCHADUW = `#version 300 es
layout(location=0) in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0., 1.); }`;
const FS_SCHADUW = `#version 300 es
precision highp float;
uniform vec2 uDoek; uniform vec2 uMid; uniform vec2 uHalf; uniform float uStraal; uniform float uZacht; uniform float uSterk;
out vec4 kleur;
float sdDoos(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uDoek.y - gl_FragCoord.y);
  float a = uSterk * (1. - smoothstep(-uZacht, uZacht, sdDoos(p - uMid, uHalf, uStraal)));
  vec2 r = min(p, uDoek - p);
  a *= smoothstep(0., uZacht * .45, min(r.x, r.y));       // naar de rand van het doek uitlopen, geen harde snede
  kleur = vec4(0., 0., 0., a);
}`;

// Vertalen en koppelen zonder op de uitslag te wachten: die vraagt maak() pas op als de browser klaar is
// (KHR_parallel_shader_compile), zodat het laden van de pagina er niet op blokkeert.
function programma(gl, vs, fs) {
  const p = gl.createProgram(), delen = [];
  for (const [soort, bron] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(soort);
    gl.shaderSource(s, bron); gl.compileShader(s); gl.attachShader(p, s); delen.push(s);
  }
  gl.linkProgram(p);
  return { p, delen, u: {} };
}
function uitslag(gl, prog) {
  if (!gl.getProgramParameter(prog.p, gl.LINK_STATUS)) throw new Error('shader: ' + (prog.delen.map(s => gl.getShaderInfoLog(s)).join(' ') || gl.getProgramInfoLog(prog.p)));
  for (let i = 0, n = gl.getProgramParameter(prog.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const naam = gl.getActiveUniform(prog.p, i).name; prog.u[naam] = gl.getUniformLocation(prog.p, naam); }
}

/* ---------- De telefoon ---------- */
// doek: het canvas; raak: het (onzichtbare) toestel in de pagina dat de plek en de maat bepaalt en de aanrakingen krijgt;
// beelden: de vier <img> van de schermen; opTik: tik op het scherm; opSleep: de bezoeker pakt de telefoon vast.
export function maak({ doek, raak, beelden, rustig = false, opTik = () => {}, opSleep = () => {} }) {
  const gl = doek.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, stencil: false });
  if (!gl) throw new Error('geen WebGL2');
  // Gladde randen. Op een scherm met weinig beeldpunten (gewone laptop of monitor) tekenen we het doek op dubbele maat
  // en laat de browser het verkleinen: dan zijn de rand van het toestel en de glans op het metaal geen trapjes meer.
  // Telefoons houden hun eigen maat (hooguit 2), daar zijn de beeldpunten al fijn genoeg en telt elke milliseconde.
  const muisScherm = matchMedia('(pointer:fine)').matches, glad = !!(gl.getContextAttributes() || {}).antialias;
  const tekenSchaal = () => {
    const d = window.devicePixelRatio || 1;
    const s = muisScherm && d < 2 ? Math.min(d * 2, 3) : Math.min(d, 2);
    return glad ? s : Math.min(s * 1.5, 3);   // geeft de videokaart geen kantvervaging, dan nog wat ruimer tekenen
  };

  /* --- toestand --- */
  let model, tel, schaduw, vaoTel, vaoSchaduw, textuur = [], scherp = null, scherpte = 0;   // gevuld bij de opbouw, onderaan
  let gestopt = false, gereed = false, wilKomen = false, wachtFrame = 0, vorige = 0, frames = 0;
  let breed = 0, hoog = 0, pxEenheid = 145, midX = 0, midY = 0, dpr = 1;   // maat van het doek en de plek van de telefoon erin
  let gier = 0, stamp = 0, vGier = 0, vStamp = 0;                           // stand (graden, CSS-zin: rotateY / rotateX) en snelheid
  let rustY = 0, rustX = 0, wijsY = 0, wijsX = 0, rondjes = 0;              // ruststand per stap, meekijken met de muis, hele rondjes
  let veer = 6;                                                             // stijfheid van het uitveren
  let van = 0, naar = 0, meng = 1, richt = 1;                               // schermwissel
  let hint = 0, hintTot = 0;                                                // gouden rand om de eerste klus
  let sleep = null;                                                         // lopende aanraking
  const api = {};

  /* --- maat en plek: het doek ligt over het toestel heen, met ruimte voor draaien en schaduw --- */
  const meet = () => {
    const b = raak.offsetWidth, h = raak.offsetHeight;
    if (!b || !h) return;
    const mx = Math.max(28, Math.min(120, (document.documentElement.clientWidth - b) / 2)), boven = 70, onder = 170;
    const links = raak.offsetLeft - mx, top = raak.offsetTop - boven, nieuweDpr = tekenSchaal();
    // Niets veranderd (bijvoorbeeld alleen de adresbalk die in- of uitschuift tijdens scrollen): niets doen, dus ook niet tekenen.
    if (breed === b + 2 * mx && hoog === h + boven + onder && dpr === nieuweDpr && doek.style.left === links + 'px' && doek.style.top === top + 'px') return;
    breed = b + 2 * mx; hoog = h + boven + onder; midX = breed / 2; midY = boven + h / 2; pxEenheid = b / 2 / HW; dpr = nieuweDpr;
    doek.style.left = links + 'px'; doek.style.top = top + 'px';
    doek.style.width = breed + 'px'; doek.style.height = hoog + 'px';
    const bw = Math.round(breed * dpr), bh = Math.round(hoog * dpr);
    if (doek.width !== bw || doek.height !== bh) { doek.width = bw; doek.height = bh; }
    teken();
  };

  /* --- tekenen --- */
  const mvp = new Float32Array(16), draai = new Float32Array(9);
  const render = () => {
    if (gestopt || !gereed || !breed) return;
    frames++;
    const y = gier * GR, x = -stamp * GR, cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x);
    // Draaiing: eerst om de staande as (gier), dan om de liggende as (stamp). Kolomsgewijs.
    draai[0] = cy; draai[1] = sx * sy; draai[2] = -cx * sy;
    draai[3] = 0; draai[4] = cx; draai[5] = sx;
    draai[6] = sy; draai[7] = -sx * cy; draai[8] = cx * cy;
    // Projectie: op het vlak z = 0 is één eenheid pxEenheid pixels; het midden van de telefoon ligt op (midX, midY).
    const px = 2 * pxEenheid * OOG / breed, py = 2 * pxEenheid * OOG / hoog, ox = 2 * midX / breed - 1, oy = 1 - 2 * midY / hoog;
    const dichtbij = OOG - 3, ver = OOG + 3, a = -(ver + dichtbij) / (ver - dichtbij), b = -2 * ver * dichtbij / (ver - dichtbij);
    // mvp = P * V * M, met V = verschuiving (0, 0, -OOG) en M = draai. Uitgeschreven per kolom van M.
    for (let k = 0; k < 3; k++) {
      const mx = draai[k * 3], my = draai[k * 3 + 1], mz = draai[k * 3 + 2];
      mvp[k * 4] = px * mx - ox * mz; mvp[k * 4 + 1] = py * my - oy * mz; mvp[k * 4 + 2] = a * mz; mvp[k * 4 + 3] = -mz;
    }
    mvp[12] = ox * OOG; mvp[13] = oy * OOG; mvp[14] = -a * OOG + b; mvp[15] = OOG;

    gl.viewport(0, 0, doek.width, doek.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Schaduw: de omtrek van de telefoon zoals hij nu gedraaid staat, een stuk naar rechtsonder.
    const s = pxEenheid / 145 * dpr;
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(schaduw.p); gl.bindVertexArray(vaoSchaduw);
    gl.uniform2f(schaduw.u.uDoek, doek.width, doek.height);
    gl.uniform2f(schaduw.u.uMid, midX * dpr + 34 * s, midY * dpr + 54 * s);
    gl.uniform2f(schaduw.u.uHalf, (Math.abs(cy) * HW + Math.abs(sy) * HT) * pxEenheid * dpr, (Math.abs(cx) * HH + Math.abs(sx) * HT) * pxEenheid * dpr);
    gl.uniform1f(schaduw.u.uStraal, HOEK * pxEenheid * dpr * Math.abs(cy));
    gl.uniform1f(schaduw.u.uZacht, 84 * s); gl.uniform1f(schaduw.u.uSterk, .62);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(tel.p); gl.bindVertexArray(vaoTel);
    gl.uniformMatrix4fv(tel.u.uMVP, false, mvp); gl.uniformMatrix3fv(tel.u.uDraai, false, draai);
    gl.uniform3f(tel.u.uOog, 0, 0, OOG);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textuur[van]); gl.uniform1i(tel.u.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textuur[naar]); gl.uniform1i(tel.u.uB, 1);
    gl.uniform1f(tel.u.uMeng, meng); gl.uniform1f(tel.u.uRicht, richt);
    gl.uniform1f(tel.u.uHint, hint);
    gl.uniform4f(tel.u.uHintVak, 0, SH * (1 - 2 * .4825), SW * .92, SH * .125);   // de eerste klus op het scherm Vandaag
    gl.drawElements(gl.TRIANGLES, model.driehoeken.length, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  };

  /* --- beweging: een veer naar de ruststand; de lus stopt zodra alles stilstaat --- */
  const doelY = () => rustY + wijsY + 360 * rondjes, doelX = () => rustX + wijsX;
  const lus = nu => {
    wachtFrame = 0;
    if (gestopt) return;
    const dt = Math.min((nu - vorige) / 1000 || 0, .1);
    vorige = nu;
    let bezig = false;
    if (!sleep || !sleep.sleept) {
      if (rustig) { gier = doelY(); stamp = doelX(); vGier = vStamp = 0; }
      else {
        // Kritisch gedempte veer, in kleine stapjes zodat een haperend frame geen sprong geeft.
        for (let rest = dt; rest > 0; rest -= 1 / 240) {
          const h = Math.min(rest, 1 / 240);
          vGier += (veer * veer * (doelY() - gier) - 2 * veer * vGier) * h; gier += vGier * h;
          vStamp += (veer * veer * (doelX() - stamp) - 2 * veer * vStamp) * h; stamp += vStamp * h;
        }
        if (Math.abs(doelY() - gier) > .03 || Math.abs(vGier) > .2 || Math.abs(doelX() - stamp) > .03 || Math.abs(vStamp) > .2) bezig = true;
        else { rondjes = 0; gier = doelY(); stamp = doelX(); vGier = vStamp = 0; }   // tot rust: hele rondjes vergeten
      }
    }
    if (meng < 1) { meng = rustig ? 1 : Math.min(1, meng + dt / .55); bezig = bezig || meng < 1; }
    if (hintTot) {
      const t = (hintTot - nu) / 1000;                       // twee zachte pulsen, daarna weg
      hint = t > 0 && t < 3.2 ? Math.sin((3.2 - t) / 1.6 * Math.PI) ** 2 * .9 : 0;
      if (t > 0) bezig = true; else hintTot = 0;
    }
    render();
    if (bezig || (sleep && sleep.sleept)) teken();
  };
  function teken() { if (!wachtFrame && !gestopt) wachtFrame = requestAnimationFrame(lus); }

  /* --- vastpakken: opzij slepen draait, loslaten veert terug naar voren (of maakt het rondje af) --- */
  const PER_PX = .42;
  const neer = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sleep = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: e.timeStamp, t0: e.timeStamp, sleept: false, v: 0, aanraking: e.pointerType !== 'mouse' };
  };
  const beweeg = e => {
    if (!sleep || e.pointerId !== sleep.id) return;
    const dx = e.clientX - sleep.x, dy = e.clientY - sleep.y, dt = Math.max(1, e.timeStamp - sleep.t);
    if (!sleep.sleept) {
      const tx = e.clientX - sleep.x0, ty = e.clientY - sleep.y0;
      if (Math.hypot(tx, ty) < 7) return;
      if (sleep.aanraking && Math.abs(ty) > Math.abs(tx)) { sleep = null; return; }   // omhoog/omlaag vegen is scrollen
      sleep.sleept = true; raak.classList.add('sleept');
      try { raak.setPointerCapture(sleep.id); } catch (_) {}
      wijsY = wijsX = 0; hintTot = 0; hint = 0; opSleep();
    }
    gier += dx * PER_PX;
    if (!sleep.aanraking) stamp = Math.max(-24, Math.min(24, stamp - dy * .22));
    sleep.v = sleep.v * .6 + (dx * PER_PX / dt * 1000) * .4;
    sleep.x = e.clientX; sleep.y = e.clientY; sleep.t = e.timeStamp;
    vorige = performance.now(); teken();
  };
  const los = e => {
    if (!sleep || e.pointerId !== sleep.id) return;
    const s = sleep; sleep = null;
    raak.classList.remove('sleept');
    if (!s.sleept) {
      // Een tik: alleen als het scherm naar voren staat.
      if (e.type === 'pointerup' && e.timeStamp - s.t0 < 600 && Math.abs(((gier - rustY) % 360 + 540) % 360 - 180) < 50) opTik();
      return;
    }
    const stil = e.timeStamp - s.t > 90 ? 0 : s.v;           // even stilgehouden voor het loslaten = geen zwiep
    vGier = Math.max(-1400, Math.min(1400, stil)); vStamp = 0;
    rondjes = Math.round((gier + vGier * .32 - rustY - wijsY) / 360);   // dichtstbijzijnde stand met het scherm naar voren
    veer = 5.2; vorige = performance.now(); teken();
  };
  raak.addEventListener('pointerdown', neer);
  raak.addEventListener('pointermove', beweeg);
  raak.addEventListener('pointerup', los);
  raak.addEventListener('pointercancel', los);

  // Met een muis kijkt de telefoon een klein beetje mee naar de aanwijzer.
  const fijn = matchMedia('(hover:hover) and (pointer:fine)');
  const gebied = raak.closest('header') || raak.parentElement;
  const kijk = e => {
    if (!fijn.matches || rustig || sleep || e.pointerType !== 'mouse') return;
    const r = raak.getBoundingClientRect(), nx = (e.clientX - r.left - r.width / 2) / (innerWidth / 2), ny = (e.clientY - r.top - r.height / 2) / (innerHeight / 2);
    wijsY = Math.max(-1, Math.min(1, nx)) * 7; wijsX = -Math.max(-1, Math.min(1, ny)) * 5;
    veer = 5.2; teken();
  };
  const kijkWeg = () => { if (wijsY || wijsX) { wijsY = wijsX = 0; teken(); } };
  gebied.addEventListener('pointermove', kijk, { passive: true });
  gebied.addEventListener('pointerleave', kijkWeg);

  const ro = 'ResizeObserver' in window ? new ResizeObserver(meet) : null;
  if (ro) ro.observe(raak);
  addEventListener('resize', meet);
  // De pagina luistert naar 'toestel3d-weg' en zet dan de CSS-telefoon terug.
  const meldAf = () => { gestopt = true; cancelAnimationFrame(wachtFrame); setTimeout(() => doek.dispatchEvent(new Event('toestel3d-weg')), 0); };
  const weg = e => { e.preventDefault(); meldAf(); };
  doek.addEventListener('webglcontextlost', weg);

  /* --- opbouw in stukjes, zodat het laden van de pagina nergens lang op blokkeert --- */
  // 1. model, buffers en shaders (de browser vertaalt de shaders op de achtergrond);
  // 2. zodra die klaar zijn het eerste schermbeeld; dan mag de telefoon binnenkomen;
  // 3. de andere schermbeelden één voor één op een rustig moment.
  const rustigMoment = fn => { const doe = () => { if (!gestopt) fn(); }; if (window.requestIdleCallback) requestIdleCallback(doe, { timeout: 1500 }); else setTimeout(doe, 250); };

  // Schermbeeld i als textuur. Decoderen en omkeren gebeurt buiten de hoofddraad (createImageBitmap) waar dat kan.
  const beloofd = [];
  const laad = i => beloofd[i] || (beloofd[i] = new Promise(klaar => {
    const img = beelden[i];
    const zet = (bron, omkeren) => {
      if (!gestopt && bron) {
        gl.bindTexture(gl.TEXTURE_2D, textuur[i]);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, omkeren);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bron);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (scherp) gl.texParameterf(gl.TEXTURE_2D, scherp.TEXTURE_MAX_ANISOTROPY_EXT, scherpte || (scherpte = Math.min(8, gl.getParameter(scherp.MAX_TEXTURE_MAX_ANISOTROPY_EXT))));
        if (bron.close) bron.close();
        teken();
      }
      klaar();
    };
    // Eerst via een blob: dan decodeert en keert de browser het beeld buiten de hoofddraad om (het bestand komt
    // uit de cache, de <img> heeft het al opgehaald). Lukt dat niet, dan rechtstreeks vanaf de <img>.
    const begin = () => {
      const direct = () => (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => zet(img.naturalWidth ? img : null, true));
      if (!window.createImageBitmap || !window.fetch) return direct();
      fetch(img.currentSrc || img.src).then(r => r.ok ? r.blob() : Promise.reject())
        .then(blob => createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }))
        .then(bitmap => zet(bitmap, false), direct);
    };
    if (img.complete) begin(); else { img.addEventListener('load', begin, { once: true }); img.addEventListener('error', () => zet(null), { once: true }); }
  }));
  const rest = () => { const i = beelden.findIndex((_, k) => !beloofd[k]); if (i >= 0) rustigMoment(() => laad(i).then(rest)); };

  let parallel = null;
  const wachtOpShaders = () => {
    if (gestopt) return;
    if (parallel && !(gl.getProgramParameter(tel.p, parallel.COMPLETION_STATUS_KHR) && gl.getProgramParameter(schaduw.p, parallel.COMPLETION_STATUS_KHR))) { requestAnimationFrame(wachtOpShaders); return; }
    try { uitslag(gl, tel); uitslag(gl, schaduw); } catch (fout) { console.warn(fout.message); meldAf(); return; }
    laad(naar).then(() => {
      if (gestopt) return;
      gereed = true;
      if (wilKomen) api.kom(); else teken();
      rest();
    });
  };
  // Eerst de shaders aan het werk zetten (de browser vertaalt ze op de achtergrond), in een volgende taak het model.
  const opbouwShaders = () => {
    if (gestopt) return;
    tel = programma(gl, VS, FS); schaduw = programma(gl, VS_SCHADUW, FS_SCHADUW);
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    scherp = gl.getExtension('EXT_texture_filter_anisotropic');
    setTimeout(opbouwModel, 0);
  };
  const opbouwModel = () => {
    if (gestopt) return;
    model = bouwModel();

    vaoTel = gl.createVertexArray();
    gl.bindVertexArray(vaoTel);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, model.punten, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.driehoeken, gl.STATIC_DRAW);

    vaoSchaduw = gl.createVertexArray();
    gl.bindVertexArray(vaoSchaduw);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Tot een afdruk geladen is, staat er het donkere vlak van de app.
    textuur = beelden.map(() => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([34, 34, 36, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
    wachtOpShaders();
  };
  setTimeout(opbouwShaders, 0);

  return Object.assign(api, {
    // Ruststand in graden zoals CSS ze kent: rotateX(rx) rotateY(ry).
    rust(rx, ry, direct) {
      rustX = rx; rustY = ry; veer = 4.2;
      if (direct) { gier = doelY(); stamp = doelX(); vGier = vStamp = 0; }
      teken();
    },
    // Naar scherm n. direct = zonder overgang.
    stap(n, direct) {
      if (n === naar && meng === 1) return;
      van = naar; richt = n >= van ? 1 : -1; naar = n; meng = direct || rustig ? 1 : 0;
      if (textuur.length) laad(n);                              // zit dit beeld er nog niet in, dan nu met voorrang
      hintTot = 0; hint = 0; vorige = performance.now(); teken();
    },
    // Binnenkomst: de telefoon draait één keer van achteren naar voren. Wacht tot model en eerste beeld klaar zijn.
    kom() {
      if (!gereed) { wilKomen = true; return; }
      meet();
      if (!rustig) { gier = doelY() - 205; stamp = doelX() - 7; vGier = 0; veer = 3.5; }
      vorige = performance.now(); render();
      doek.classList.add('aan'); teken();
    },
    // Gouden rand om de eerste klus, als wenk dat je op het scherm kunt tikken.
    wenk() { if (!rustig && naar === 0) { hintTot = performance.now() + 3200; teken(); } },
    stand: () => ({ gier, stamp, stap: naar, frames, bezig: !!wachtFrame, gereed }),
    stop() {
      gestopt = true; cancelAnimationFrame(wachtFrame);
      if (ro) ro.disconnect();
      removeEventListener('resize', meet);
      raak.removeEventListener('pointerdown', neer); raak.removeEventListener('pointermove', beweeg);
      raak.removeEventListener('pointerup', los); raak.removeEventListener('pointercancel', los);
      gebied.removeEventListener('pointermove', kijk); gebied.removeEventListener('pointerleave', kijkWeg);
      doek.removeEventListener('webglcontextlost', weg);
      const verlies = gl.getExtension('WEBGL_lose_context');
      if (verlies && !gl.isContextLost()) verlies.loseContext();   // geheugen van de videokaart teruggeven
    },
  });
}
