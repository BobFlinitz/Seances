// Données de l'utilisateur : enregistrement local, nettoyage des données importées, liens de partage.
import { EXERCISES, TEMPLATES, THEMES, EXTRAS } from './data.js';
import { parseDsl } from './board.js';

const KEY = 'seances-v1';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const BASE = new Map(EXERCISES.map(x => [x.id, x]));

/* ---------- Nettoyage : tout ce qui vient d'un lien ou d'un fichier passe par ici ---------- */
const str = (v, n = 4000) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, n) : '');
const num = (v, lo, hi, def) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, +v)) : def);
const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const id = v => (/^[\w-]{1,40}$/.test(str(v)) ? str(v) : uid());

export function cleanBoard(b) {
  if (!b || typeof b !== 'object') return null;
  const c = v => num(v, -20, 170, 0), e = [];
  for (const el of arr(b.e, 300)) {
    if (!el || typeof el !== 'object') continue;
    if (el.t === 'p') e.push({ t: 'p', c: 'brjk'.includes(el.c) && el.c ? el.c : 'b', x: c(el.x), y: c(el.y), n: str(el.n, 2) });
    else if (['o', 'c', 'h'].includes(el.t)) e.push({ t: el.t, x: c(el.x), y: c(el.y) });
    else if (el.t === 'g') e.push({ t: 'g', x: c(el.x), y: c(el.y), s: num(el.s, 4, 60, 14), r: num(el.r, 0, 360, 0) });
    else if (el.t === 'F' || el.t === 'Z') e.push({ t: el.t, x: c(el.x), y: c(el.y), w: num(el.w, 1, 150, 20), h: num(el.h, 1, 150, 20) });
    else if (el.t === 'l') {
      const p = arr(el.p, 80).filter(Array.isArray).map(q => [c(q[0]), c(q[1])]);
      if (p.length > 1) e.push({ t: 'l', k: ['P', 'D', 'R', 'L'].includes(el.k) ? el.k : 'P', p });
    }
  }
  return { o: b.o === 'p' ? 'p' : 'l', bg: ['terrain', 'demi'].includes(b.bg) ? b.bg : 'vide', e };
}
export function cleanSession(s) {
  if (!s || typeof s !== 'object') return null;
  return {
    id: id(s.id), titre: str(s.titre, 120), date: /^\d{4}-\d\d-\d\d$/.test(str(s.date)) ? s.date : '', joueurs: num(s.joueurs, 0, 99, 0),
    but: num(s.but, 0, 300, 90), theme: THEMES.includes(s.theme) ? s.theme : '', age: ['8-9', '10-12'].includes(s.age) ? s.age : '', notes: str(s.notes), maj: num(s.maj, 0, 9e15, Date.now()),
    items: arr(s.items, 60).filter(i => i && typeof i === 'object').map(i => ({ id: id(i.id), ex: str(i.ex, 40), nom: str(i.nom, 120), min: Math.round(num(i.min, 1, 180, 10)), note: str(i.note, 1000) })),
  };
}
// Anciens thèmes générés par mots-clés, encore présents dans les fiches déjà créées.
const OLD = { 'Conduite': THEMES[0], 'Dribble et 1c1': THEMES[1], 'Passe': THEMES[3], 'Tir': THEMES[6], 'Jeu collectif': THEMES[4], 'Défense': THEMES[7],
  'Coordination': EXTRAS[0], 'Vitesse et réaction': EXTRAS[0], 'Jonglage': EXTRAS[1] };
const TEXTS = ['theme', 'joueurs', 'terrain', 'materiel', 'deroulement', 'variantes', 'coaching'];
export function cleanExercise(x) {
  if (!x || typeof x !== 'object') return null;
  const o = { id: /^u[\w-]{1,40}$/.test(str(x.id)) ? x.id : 'u' + uid(), perso: true, nom: str(x.nom, 120) || 'Exercice sans nom', part: 'EAJVR'.includes(x.part) && str(x.part).length === 1 ? x.part : 'A',
    min: Math.round(num(x.min, 1, 180, 10)), age: [num(x.age?.[0], 5, 18, 8), num(x.age?.[1], 5, 18, 12)], maj: num(x.maj, 0, 9e15, Date.now()) };
  for (const k of TEXTS) o[k] = str(x[k]);
  o.skills = [...new Set(arr(x.skills, 12).map(v => OLD[v] || v))].filter(v => THEMES.includes(v) || EXTRAS.includes(v)); o.gear = arr(x.gear, 12).map(v => str(v, 40));
  o.board = cleanBoard(x.board);
  return o;
}
const cleanTableau = t => (t && typeof t === 'object' ? { id: id(t.id), nom: str(t.nom, 120), maj: num(t.maj, 0, 9e15, Date.now()), board: cleanBoard(t.board) || { o: 'p', bg: 'vide', e: [] } } : null);

/* ---------- État ---------- */
const blank = () => ({ seances: [], perso: [], tableaux: [], schemas: {}, favoris: [], masques: [], run: null, theme: '', sauvegarde: 0 });
export let S = blank();
export let storageOk = true;

function cleanState(d) {
  const o = blank();
  if (!d || typeof d !== 'object') return o;
  o.seances = arr(d.seances, 2000).map(cleanSession).filter(Boolean);
  o.perso = arr(d.perso, 2000).map(cleanExercise).filter(Boolean);
  o.tableaux = arr(d.tableaux, 2000).map(cleanTableau).filter(Boolean);
  if (d.schemas && typeof d.schemas === 'object') for (const [k, v] of Object.entries(d.schemas)) { const b = cleanBoard(v); if (BASE.has(k) && b) o.schemas[k] = b; }
  o.favoris = arr(d.favoris, 5000).map(v => str(v, 40));
  o.masques = arr(d.masques, 5000).map(v => str(v, 40)).filter(v => BASE.has(v) || o.perso.some(x => x.id === v));
  o.theme = ['light', 'dark'].includes(d.theme) ? d.theme : '';
  o.sauvegarde = num(d.sauvegarde, 0, 9e15, 0);
  if (d.run && typeof d.run === 'object') o.run = { sid: str(d.run.sid, 40), i: num(d.run.i, 0, 99, 0), reste: num(d.run.reste, -864e5, 864e5, 0), fin: num(d.run.fin, 0, 9e15, 0), bip: !!d.run.bip };
  return o;
}
export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) S = cleanState(JSON.parse(raw)); } catch { storageOk = false; }
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch { storageOk = false; }
  return storageOk;
}

/* ---------- Accès ---------- */
// Un exercice supprimé quitte la banque, mais sa fiche reste lisible dans les séances qui l'utilisent.
export const allExercises = () => [...S.perso, ...EXERCISES].filter(x => !S.masques.includes(x.id));
export const removedExercises = () => S.masques.map(getEx).filter(Boolean);
export const isRemoved = i => S.masques.includes(i);
export function setRemoved(i, on) { S.masques = S.masques.filter(m => m !== i); if (on) S.masques.push(i); save(); }
export const getEx = i => BASE.get(i) || S.perso.find(x => x.id === i) || null;
export const getSession = i => S.seances.find(s => s.id === i) || null;
export function boardOf(x) {
  if (!x) return null;
  if (x.perso) return x.board?.e.length ? x.board : null;
  return S.schemas[x.id] || (x.d ? parseDsl(x.d) : null);
}
export const total = s => s.items.reduce((a, i) => a + i.min, 0);
export const itemName = (i, find = getEx) => (i.ex && find(i.ex)?.nom) || i.nom || 'Bloc libre';

export function newSession(o = {}) {
  const s = cleanSession({ titre: '', date: '', joueurs: 12, but: 90, items: [], ...o, id: uid(), maj: Date.now() });
  s.items.forEach(i => { i.id = uid(); });
  S.seances.push(s); save();
  return s;
}
export function fromTemplate(tid) {
  const t = TEMPLATES.find(x => x.id === tid);
  return newSession({ titre: t.titre, theme: t.theme || '', joueurs: t.joueurs, but: t.items.reduce((a, i) => a + i[1], 0),
    items: t.items.map(([ex, min, note, nom]) => ({ ex, min, note: note || '', nom: nom || BASE.get(ex)?.nom || '' })) });
}
export function addItem(s, exId, nom = '') {
  const x = getEx(exId);
  s.items.push({ id: uid(), ex: x ? x.id : '', nom: x ? x.nom : nom || 'Bloc libre', min: x ? x.min : 5, note: '' });
  touch(s);
}

/* ---------- Proposition de séance ---------- */
export const AGES = { '8-9': [8, 9], '10-12': [10, 12] };
export const fitsAge = (x, a) => !a || Math.min(x.age[1], AGES[a][1]) - Math.max(x.age[0], AGES[a][0]) >= 1;
const PLAN = {
  45: [['E', 10], ['A', 15], ['J', 15], ['R', 5]],
  60: [['E', 10], ['A', 20], ['J', 25], ['R', 5]],
  75: [['E', 15], ['A', 15], ['A', 15], ['J', 20], ['R', 10]],
  90: [['E', 15], ['A', 20], ['A', 20], ['J', 25], ['R', 10]],
  105: [['E', 15], ['A', 20], ['A', 20], ['V', 15], ['J', 25], ['R', 10]],
  120: [['E', 20], ['A', 20], ['A', 20], ['V', 20], ['J', 30], ['R', 10]],
};
// Remplit la séance selon son thème, sa durée visée, l'effectif et l'âge. Les blocs déjà proposés sont évités.
export function propose(s) {
  const key = Object.keys(PLAN).map(Number).filter(k => k <= s.but).pop() || 45, extra = Math.max(0, Math.min(10, s.but - key));
  const before = new Set(s.items.map(i => i.ex)), used = new Set();
  const recent = new Set([...S.seances].filter(o => o !== s).sort((a, b) => b.maj - a.maj).slice(0, 3).flatMap(o => o.items.map(i => i.ex)));
  const pick = (part, min) => {
    const all = allExercises().filter(x => x.part === part && !used.has(x.id));
    const ok = all.filter(x => fitsAge(x, s.age) && !(s.joueurs && x.nmin > s.joueurs));
    const pool = [ok.filter(x => x.skills.includes(s.theme)), part === 'E' ? ok.filter(x => x.skills.includes(EXTRAS[0])) : ok.filter(x => !x.skills.some(k => THEMES.includes(k))), ok, all].find(l => l.length);
    if (!pool) return null;
    const score = x => { const k = x.skills.indexOf(s.theme); return (k < 0 ? 0 : k === 0 ? 3 : k === 1 ? 2.3 : 1.6) - Math.abs(x.min - min) / 10 + (S.favoris.includes(x.id) ? .6 : 0) - (before.has(x.id) ? 2.5 : 0) - (recent.has(x.id) ? 1 : 0) + Math.random() * 1.2; };
    const best = pool.map(x => [score(x), x]).sort((a, b) => b[0] - a[0])[0][1];
    used.add(best.id);
    return { id: uid(), ex: best.id, nom: best.nom, min: min + (part === 'J' ? extra : 0), note: '' };
  };
  s.items = PLAN[key].map(([p, m]) => pick(p, m)).filter(Boolean);
  if (S.run?.sid === s.id) S.run = null;
  touch(s);
}
export const touch = o => { o.maj = Date.now(); save(); };

/* ---------- Partage ---------- */
function pack(s) {
  const used = new Set(s.items.map(i => i.ex));
  return { v: 1, s, x: S.perso.filter(x => used.has(x.id)), d: Object.fromEntries(Object.entries(S.schemas).filter(([k]) => used.has(k))) };
}
const b64 = u8 => { let r = ''; for (const c of u8) r += String.fromCharCode(c); return btoa(r).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u8, st) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(st)).arrayBuffer());

export async function shareCode(s) {
  const u8 = new TextEncoder().encode(JSON.stringify(pack(s)));
  try { return 'z' + b64(await pipe(u8, new CompressionStream('deflate-raw'))); } catch { return 'j' + b64(u8); }
}
export async function readCode(text) {
  const code = String(text).trim().replace(/^[\s\S]*#\/partage\//, '').split(/\s/)[0];
  if (!/^[zj][\w-]+$/.test(code)) throw new Error('lien');
  let u8 = unb64(code.slice(1));
  if (code[0] === 'z') u8 = await pipe(u8, new DecompressionStream('deflate-raw'));
  const d = JSON.parse(new TextDecoder().decode(u8)), s = cleanSession(d.s);
  if (!s) throw new Error('lien');
  const schemas = {};
  if (d.d && typeof d.d === 'object') for (const [k, v] of Object.entries(d.d)) { const b = cleanBoard(v); if (BASE.has(k) && b) schemas[k] = b; }
  return { s, perso: arr(d.x, 60).map(cleanExercise).filter(Boolean), schemas };
}
export function importShared({ s, perso, schemas }) {
  // Exercices personnels et schémas modifiés deviennent des copies : rien d'existant n'est écrasé.
  const map = {};
  for (const x of perso) { const n = { ...x, id: 'u' + uid() }; map[x.id] = n.id; S.perso.push(n); }
  for (const [k, b] of Object.entries(schemas)) if (!S.schemas[k]) S.schemas[k] = b;
  return newSession({ ...s, items: s.items.map(i => ({ ...i, ex: map[i.ex] || i.ex })) });
}

export const backup = () => JSON.stringify({ app: 'seances', v: 1, date: new Date().toISOString(), data: { ...S, run: null } });
export function restore(text) {
  const d = JSON.parse(text);
  if (d?.app !== 'seances' || !d.data) throw new Error('fichier');
  const n = cleanState(d.data);
  let count = 0;
  for (const k of ['seances', 'perso', 'tableaux']) for (const o of n[k]) {
    const i = S[k].findIndex(x => x.id === o.id);
    if (i < 0) { S[k].push(o); count++; } else if (o.maj > S[k][i].maj) { S[k][i] = o; count++; }
  }
  for (const [k, b] of Object.entries(n.schemas)) if (!S.schemas[k]) { S.schemas[k] = b; count++; }
  S.favoris = [...new Set([...S.favoris, ...n.favoris])];
  S.masques = [...new Set([...S.masques, ...n.masques])];
  save();
  return count;
}
