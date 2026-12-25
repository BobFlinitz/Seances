// Génère js/data.js depuis le fichier d'exercices, les icônes PNG et la version du cache hors ligne.
// Usage : node tools/build.mjs
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { DIAGRAMS } from './diagrams.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MD = path.resolve(ROOT, '../../Entrainements/exercices-8-12-ans.md');

/* ---------- Exercices ---------- */
const KEYS = { 'Source': 'source', 'Thème': 'theme', 'Joueurs': 'joueurs', 'Terrain': 'terrain', 'Matériel': 'materiel',
  'Déroulement': 'deroulement', 'Variantes': 'variantes', 'Plus facile': 'facile', 'Plus dur': 'dur',
  'Coaching': 'coaching', 'Questions': 'questions', 'Durée': 'duree', 'Attention': 'attention', 'Règles': 'regles' };
const KEY_RE = new RegExp(`\\*\\*(${Object.keys(KEYS).join('|')})\\*\\*((?: \\([^)]*\\))?) : ?`, 'g');

const plain = s => s.replace(/\*\*|(?<!\*)\*(?!\*)/g, '');
function tidy(s) {
  s = plain(s).replace(/\r/g, '').split('\n').map(l => l.trim()).filter(l => l && l !== '-').join('\n');
  s = s.replace(/[\s·-]+$/, '').replace(/^\s*:\s*/, '').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
function minutes(d) {
  let m = d.match(/(\d+) × (\d+)(?:-(\d+))? min/);
  if (m) return +m[1] * +(m[3] || m[2]);
  m = d.match(/(\d+)(?:-(\d+))? min/);
  return m ? +(m[2] || m[1]) : 10;
}
const SKILLS = [
  ['Conduite', /conduite|conduire|diriger le ballon|toucher de balle/i],
  ['Dribble et 1c1', /dribbl|duel|1 c 1|1 contre 1|feinte|éliminer|protection|éviter un défenseur|corps obstacle/i],
  ['Passe', /passe(?!r par)|une-deux|conservation|remise|contrôle|prise de balle/i],
  ['Tir', /\btirs?\b|frappe|finition|conclure|marquer/i],
  ['Jeu collectif', /collectif|largeur|supériorité|ensemble|démarqu|partenaire|occupation|agrandir l'espace|jeu libre|jeu global|jeu en zones|adapter son jeu|combinaison|tout le monde/i],
  ['Défense', /défens|défendre|pressing|récupération|cadrer|interception|empêcher/i],
  ['Coordination', /coordination|motricité|agil|saut|équilibre|obstacles|corde|déplacement|perception|quatre pattes|combats/i],
  ['Vitesse et réaction', /réaction|vitesse|poursuite|vivacité|rapidité/i],
  ['Jonglage', /jongl|manipulation|adresse/i],
];
const GEAR = [
  ['Ballons', /ballon|balle/i], ['Plots ou assiettes', /plot|cône|assiette|coupelle|borne/i], ['Chasubles', /chasuble/i],
  ['Buts', /(?<!petits? )\bbuts?\b(?! mobiles| triangulaire)|(?<!petites? )cages?/i], ['Petits buts', /petits? buts?|petites? cages?/i],
  ['Cerceaux', /cerceau/i], ['Cordes', /corde/i], ['Piquets', /piquet|quille/i], ['Échelle de coordination', /échelle/i],
  ['Petites haies', /haie/i], ['Fiche de suivi', /fiche de suivi/i],
];
// Matériel évident quand la source n'en liste pas.
const GEAR_DEFAULT = {
  E7: 'ballons, plots, chasubles', A11: 'ballons', J1: 'ballons, buts, petits buts, chasubles', J2: 'ballons, petits buts, chasubles',
  J3: 'ballons, buts, chasubles', J4: 'ballons, petits buts, plots, chasubles', J5: 'ballons, buts, chasubles',
  J6: 'ballons, buts, chasubles', V1: 'ballons, plots, chasubles', V2: 'cordes, ballons', V4: 'ballons',
  V5: 'petites haies, cordes, échelle, plots', R1: 'ballons', R2: 'ballons, plots',
};
function ages(id, x) {
  const s = [x.source, x.theme, x.nom, x.raw].join(' ');
  if (/11-12 ans/.test(x.nom)) return [11, 12];
  if (/pour les 10-12 ans/.test(s)) return [10, 12];
  if (/idéal pour les 8-9 ans|catégorie G/.test(s)) return [8, 9];
  if (/catégories F et E/.test(s)) return [8, 11];
  if (/catégorie F|les U9/.test(s)) return [8, 10];
  if (/catégorie E|les U11/.test(s)) return [9, 12];
  return [8, 12];
}

const md = fs.readFileSync(MD, 'utf8').replace(/\r\n/g, '\n');
const list = [];
const blocks = [...md.matchAll(/^### ([EAJVR]\d+)\. (.*)\n([\s\S]*?)(?=^### |^---$|^## )/gm)].map(m => [m[1], m[2], m[3]]);
for (const m of md.matchAll(/^- \*\*(R\d)\. ([^*]+)\*\*(?: \(([^)]*)\))? : (.*?) Durée : (.*)$/gm))
  blocks.push([m[1], m[2], `- **Source** : ${m[3] || 'proposition'} · **Déroulement** : ${m[4]}\n- **Durée** : ${m[5]}`]);

for (const [id, nom, body] of blocks) {
  const x = { id, part: id[0], nom: plain(nom).trim(), raw: body };
  const hits = [...body.matchAll(KEY_RE)];
  hits.forEach((h, i) => {
    let v = tidy(body.slice(h.index + h[0].length, hits[i + 1]?.index ?? body.length));
    const k = KEYS[h[1]];
    x[k] = x[k] ? x[k] + '\n' + v : v;
  });
  if (/^V[1-5]$/.test(id)) {
    const i = x.source.indexOf(' · ');
    x.deroulement = tidy(x.source.slice(i + 3)); x.source = x.source.slice(0, i);
  }
  x.theme = (x.theme || '').replace(/ · .*$/, '');
  x.min = minutes(x.duree || '');
  x.age = ages(id, x);
  x.skills = SKILLS.filter(([, re]) => re.test(x.theme + ' ' + x.nom)).map(s => s[0]);
  if (!x.skills.length) x.skills = [{ V: 'Coordination', J: 'Jeu collectif', R: 'Récupération' }[x.part] || 'Coordination'];
  const g = x.materiel || GEAR_DEFAULT[id] || '';
  x.gear = GEAR.filter(([, re]) => re.test(g)).map(s => s[0]);
  if (DIAGRAMS[id]) x.d = DIAGRAMS[id];
  // Provenance et mentions « estimation » restent dans le fichier d'exercices, pas dans l'app.
  delete x.raw; delete x.source;
  for (const k of Object.keys(x)) if (typeof x[k] === 'string') x[k] = x[k].replace(/ ?\(estimation\)/g, '').trim();
  if (!x.deroulement) throw new Error('Déroulement manquant : ' + id);
  list.push(x);
}
for (const x of list) { const m = JSON.stringify(x).match(/FIFA|\bASF\b|\bSFV\b|\bFFF\b|J\+S|OFSPO|estimation|hors source|\bp\. ?\d/); if (m) throw new Error('Mention de source dans ' + x.id + ' : ' + m[0]); }
const order = 'EAJVR';
list.sort((a, b) => order.indexOf(a.part) - order.indexOf(b.part) || a.id.slice(1) - b.id.slice(1));
const ids = new Set(list.map(x => x.id));
for (const k of Object.keys(DIAGRAMS)) if (!ids.has(k)) throw new Error('Schéma sans exercice : ' + k);

const TEMPLATES = [
  { id: 'S1', titre: 'Se créer des occasions de but', cat: 'E', joueurs: 14, items: [
    ['E2', 10], ['E3', 10, '3 voleurs qui attendent leur tour'],
    ['A6', 20, '3 min libres, puis travail de la largeur et de la profondeur, puis 3 min sans arrêt en comptant les buts'],
    ['V3', 20, 'Finir par une course par équipes de 3 sur 10 m'], ['J9', 20, '7 parties de 3 min'], ['R4', 10]] },
  { id: 'S2', titre: 'Dribbler', cat: 'F', joueurs: 14, items: [
    ['E1', 20], ['A3', 20, '2 ateliers de 7, puis concours de 4 essais chacun'],
    ['E4', 20, '3 chasseurs, défi en moins de 2 min'], ['J1', 20, '7 parties de 3 min, avec 1 c 1 et 2 c 2 à côté'], ['R2', 10]] },
  { id: 'S3', titre: 'La passe : jeu, technique, jeu', cat: '', joueurs: 12, items: [
    ['E12', 15], ['A24', 15], ['J11', 20], ['', 20, 'Rotation des postes', 'Match libre'], ['R3', 5]] },
  { id: 'S4', titre: 'Quatre ateliers en rotation', cat: 'E', joueurs: 16, items: [
    ['V5', 10, 'Atelier A'], ['E16', 10, 'Atelier A'], ['E17', 10, 'Atelier B'], ['V9', 10, 'Atelier B'],
    ['A36', 20, 'Atelier C'], ['J12', 20, 'Atelier D, à 7 c 7']] },
];
for (const t of TEMPLATES) for (const [e] of t.items) if (e && !ids.has(e)) throw new Error('Modèle : ' + e);

fs.writeFileSync(path.join(ROOT, 'js/data.js'),
  '// Fichier généré par tools/build.mjs : ne pas modifier à la main.\n' +
  'export const EXERCISES = ' + JSON.stringify(list, null, 1) + ';\n' +
  'export const TEMPLATES = ' + JSON.stringify(TEMPLATES) + ';\n');

/* ---------- Icônes (iOS exige du PNG) ---------- */
function png(size, pad) {
  const S = 4, N = size * S, buf = Buffer.alloc(size * (size * 3 + 1));
  const G = [18, 92, 62], G2 = [22, 104, 71], W = [255, 255, 255], Y = [255, 209, 46];
  const u = v => (v / N - pad) / (1 - 2 * pad);
  const seg = (x, y, x1, y1, x2, y2) => {
    const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
  };
  const color = (px, py) => {
    const x = u(px), y = u(py);
    // tête de flèche, trajectoire, joueur au départ
    const a = [.8, .2], inTri = (() => {
      const d = Math.SQRT1_2, rx = (x - a[0]) * d - (y - a[1]) * d, ry = (x - a[0]) * d + (y - a[1]) * d;
      return rx <= 0 && rx >= -.24 && Math.abs(ry) <= -rx * .62;
    })();
    if (inTri) return Y;
    if (seg(x, y, .3, .7, .68, .32) < .04) return Y;
    const r = Math.hypot(x - .3, y - .7);
    if (r < .155) return W;
    if (r < .2) return G;
    if (Math.abs(Math.hypot(x - .5, y - .5) - .4) < .022) return W;
    return Math.floor((px / N) * 6) % 2 ? G2 : G;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = [0, 0, 0];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = color(x * S + i + .5, y * S + j + .5); c[0] += k[0]; c[1] += k[1]; c[2] += k[2]; }
    const o = y * (size * 3 + 1) + 1 + x * 3;
    for (let k = 0; k < 3; k++) buf[o + k] = Math.round(c[k] / (S * S));
  }
  const chunk = (t, d) => {
    const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), crc = Buffer.alloc(4);
    l.writeUInt32BE(d.length); crc.writeUInt32BE(zlib.crc32(b) >>> 0);
    return Buffer.concat([l, b, crc]);
  };
  const h = Buffer.alloc(13); h.writeUInt32BE(size, 0); h.writeUInt32BE(size, 4); h[8] = 8; h[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(buf, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
fs.writeFileSync(path.join(ROOT, 'icons/icon-180.png'), png(180, .04));
fs.writeFileSync(path.join(ROOT, 'icons/icon-192.png'), png(192, .04));
fs.writeFileSync(path.join(ROOT, 'icons/icon-512.png'), png(512, .04));
fs.writeFileSync(path.join(ROOT, 'icons/icon-maskable.png'), png(512, .14));

/* ---------- Version du cache ---------- */
const FILES = ['index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/board.js', 'js/store.js', 'js/data.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png'];
const hash = crypto.createHash('sha256');
for (const f of FILES) hash.update(fs.readFileSync(path.join(ROOT, f)));
const v = hash.digest('hex').slice(0, 10);
const swPath = path.join(ROOT, 'sw.js');
fs.writeFileSync(swPath, fs.readFileSync(swPath, 'utf8')
  .replace(/const VERSION = '.*';/, `const VERSION = '${v}';`)
  .replace(/const FILES = \[[\s\S]*?\];/, `const FILES = ${JSON.stringify(['./', ...FILES])};`));

if (process.argv.includes('-v')) for (const x of list) console.log(x.id, x.min + "'", x.age.join('-'), x.skills.join('/'), '|', x.gear.join('/'), x.d ? '' : '(sans schéma)');
console.log(`${list.length} exercices, ${Object.keys(DIAGRAMS).length} schémas, version ${v}`);
