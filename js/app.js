import { EXERCISES, TEMPLATES, THEMES, EXTRAS } from './data.js';
import { boardSvg, boardPng, emptyBoard, mountEditor, TOOLS, toolIcon } from './board.js';
import * as store from './store.js';
import { S, save, touch, getEx, getSession, boardOf, total, itemName, uid } from './store.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PARTS = { E: 'Échauffement', A: 'Apprendre', J: 'Matchs', V: 'Variété', R: 'Retour au calme' };
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const frDate = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => (d ? new Date(d + 'T12:00').toLocaleDateString('fr-CH', o) : 'Sans date');

const ICON = {
  back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', share: '<path d="M12 15V4M8 7.5L12 3.5l4 4M6 11H5v9h14v-9h-1"/>',
  star: '<path d="M12 4l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>', grip: '<path d="M5 9h14M5 15h14"/>', play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  pause: '<path d="M8.5 6v12M15.5 6v12" stroke-width="3.4"/>', prev: '<path d="M17 6l-8 6 8 6zM6.5 6v12"/>', next: '<path d="M7 6l8 6-8 6zM17.5 6v12"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  undo: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4"/>', redo: '<path d="M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h4"/>', trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>', turn: '<path d="M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4"/>',
  seances: '<path d="M5 6h14v14H5zM5 10h14M9 3.5V7M15 3.5V7"/>', exos: '<path d="M4 6h4v4H4zM4 14h4v4H4zM11.5 8H20M11.5 16H20"/>', tableau: '<path d="M4 5h16v14H4zM12 5v14M12 9.5a2.5 2.5 0 0 1 0 5a2.5 2.5 0 0 1 0-5"/>', plusmenu: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const btn = (a, label, cls = '', icon = '') => `<button type="button" class="btn ${cls}" data-a="${esc(a)}">${icon ? ic(icon) : ''}<span>${label}</span></button>`;
const iconBtn = (a, label, icon, cls = '', extra = '') => `<button type="button" class="icon-btn ${cls}" data-a="${esc(a)}" aria-label="${esc(label)}" ${extra}>${ic(icon)}</button>`;

/* ---------- Texte des fiches ---------- */
function rich(s) {
  let out = '', list = '';
  const close = () => { if (list) { out += `</${list}>`; list = ''; } };
  for (const l of String(s || '').split('\n')) {
    const m = l.match(/^(?:(\d+)\.|-) (.*)$/);
    if (m) { const t = m[1] ? 'ol' : 'ul'; if (list !== t) { close(); out += `<${t}>`; list = t; } out += `<li>${esc(m[2][0].toUpperCase() + m[2].slice(1))}</li>`; } else if (l.trim()) { close(); out += `<p>${esc(l)}</p>`; }
  }
  close();
  return out;
}
const FIELDS = [['deroulement', 'Déroulement'], ['coaching', 'Coaching'], ['questions', 'Questions à poser'], ['variantes', 'Variantes'], ['facile', 'Plus facile'], ['dur', 'Plus dur'], ['regles', 'Règles'], ['attention', 'Attention']];
const sections = (x, tag = 'h2') => FIELDS.filter(([k]) => x[k]).map(([k, l]) => `<section class="txt"><${tag}>${l}</${tag}>${rich(x[k])}</section>`).join('');
const facts = x => `<dl class="facts">${[['joueurs', 'Joueurs'], ['terrain', 'Terrain'], ['materiel', 'Matériel']].filter(([k]) => x[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(x[k])}</dd></div>`).join('')}</dl>`;
const LEGEND = '<p class="legend"><span><i class="lg p"></i>Passe ou tir</span><span><i class="lg d"></i>Conduite</span><span><i class="lg r"></i>Course</span></p>';

/* ---------- Navigation ---------- */
const view = $('#view'), tabs = $('#tabs');
let depth = 0, cleanup = null, lastHash = '';
const scrolls = new Map();
const go = (h, replace) => { if (replace) { history.replaceState(null, '', h); render(); } else location.hash = h; };
const back = fallback => { if (depth > 0) { depth -= 2; history.back(); } else go(fallback, true); };
const header = (title, o = {}) => `<header class="bar">${o.back ? iconBtn('back:' + o.back, 'Retour', 'back') : ''}<h1${o.small ? ' class="small"' : ''}>${title}</h1><div class="bar-end">${o.end || ''}</div></header>`;

const ROUTES = { seances: vSessions, seance: vSession, ajouter: vPick, exos: vLibrary, exo: vExercise, exoform: vExerciseForm, tableaux: vBoards, tableau: vBoardEditor, terrain: vField, plus: vMore, partage: vShared };
const TAB_OF = { seances: 'seances', seance: 'seances', ajouter: 'seances', partage: 'seances', exos: 'exos', exo: 'exos', exoform: 'exos', tableaux: 'tableaux', plus: 'plus' };

function render() {
  if (cleanup) { cleanup(); cleanup = null; }
  if ($('#sheet').open) $('#sheet').close();
  const [name, ...args] = location.hash.replace(/^#\//, '').split('/');
  const r = ROUTES[name] ? name : 'seances';
  document.body.className = 'r-' + r;
  tabs.hidden = r === 'tableau' || r === 'terrain';
  $$('a', tabs).forEach(a => (a.dataset.tab === TAB_OF[r] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  ROUTES[r](...args);
  scrollTo(0, scrolls.get(location.hash) || 0);
}
// Redessine l'écran sans perdre la position de défilement.
function refresh() { const y = scrollY; render(); scrollTo(0, y); }
addEventListener('hashchange', () => { scrolls.set(lastHash, lastScroll); lastHash = location.hash; depth++; render(); });
let lastScroll = 0;
addEventListener('scroll', () => { lastScroll = scrollY; }, { passive: true });

/* ---------- Messages et feuilles ---------- */
let toastTimer, undoFn;
function toast(msg, undo) {
  const t = $('#toast');
  undoFn = undo;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" data-a="undo">Annuler</button>' : ''}`;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 2600);
}
function sheet(title, html) {
  const d = $('#sheet');
  d.innerHTML = `<div class="sheet-in"><header><h2>${title}</h2>${iconBtn('close', 'Fermer', 'close')}</header>${html}</div>`;
  if (!d.open) d.showModal();
  d.firstElementChild.scrollTop = 0;
}
const closeSheet = () => $('#sheet').close();
$('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) closeSheet(); });

const persist = o => { touch(o); if (!store.storageOk) toast('Enregistrement impossible : espace de stockage bloqué ou plein.'); };

/* ---------- Séances ---------- */
const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
const ageOpts = cur => opt('', 'Tous', cur) + opt('8-9', '8-9 ans', cur) + opt('10-12', '10-12 ans', cur);
const durOpts = cur => [...new Set([45, 60, 75, 80, 90, 105, 120, cur])].sort((a, b) => a - b).map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${m} min</option>`).join('');
const partOf = i => getEx(i.ex)?.part || 'X';
const timeline = (s, i = -1) => `<div class="timeline" role="img" aria-label="${total(s)} minutes au total">${s.items.map((it, k) => `<i class="p-${partOf(it)}${k === i ? ' now' : ''}" style="flex-grow:${it.min}"></i>`).join('') || '<i class="p-0" style="flex-grow:1"></i>'}</div>`;

function vSessions() {
  const now = today(), byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || b.maj - a.maj;
  const next = S.seances.filter(s => !s.date || s.date >= now).sort(byDate), past = S.seances.filter(s => s.date && s.date < now).sort((a, b) => b.date.localeCompare(a.date));
  const card = s => `<a class="card session" href="#/seance/${s.id}"><span class="when">${esc(frDate(s.date))}</span><strong>${esc(s.titre || 'Séance sans titre')}</strong>${timeline(s)}<span class="meta">${s.theme && s.theme !== s.titre ? esc(s.theme) + '<br>' : ''}${total(s)} min, ${plural(s.items.length, 'bloc')}, ${plural(s.joueurs, 'joueur')}</span></a>`;
  const run = S.run && getSession(S.run.sid);
  view.innerHTML = header('Séances', { end: btn('new', 'Nouvelle', 'primary', 'plus') }) + `
    ${run ? `<a class="resume" href="#/terrain/${run.id}">${ic('play')}<span>Reprendre « ${esc(run.titre || 'Séance sans titre')} »</span></a>` : ''}
    ${next.length ? `<div class="stack">${next.map(card).join('')}</div>` : `<div class="empty"><p>${past.length ? 'Aucune séance à venir.' : 'Aucune séance pour l’instant.'}</p><p>Touche « Nouvelle » pour partir d’un thème, ou choisis un des modèles ci-dessous.</p></div>`}
    ${past.length ? `<h2 class="group">Passées</h2><div class="stack">${past.map(card).join('')}</div>` : ''}
    <h2 class="group">Modèles</h2>
    <div class="stack">${TEMPLATES.map(t => { const s = { items: t.items.map(([ex, min]) => ({ ex, min })) }; return `<button type="button" class="card session" data-a="template:${t.id}"><strong>${esc(t.titre)}</strong>${timeline(s)}<span class="meta">${total(s)} min, ${t.joueurs} joueurs${t.cat ? `, catégorie ${t.cat}` : ''}</span></button>`; }).join('')}</div>`;
}

const balance = s => { const d = s.but - total(s); return d > 0 ? `encore ${d} min à remplir` : d < 0 ? `${-d} min de trop` : 'durée atteinte'; };
const gearOf = s => { const g = new Set(); s.items.forEach(i => getEx(i.ex)?.gear.forEach(x => g.add(x))); return [...g]; };

function vSession(sid) {
  const s = getSession(sid);
  if (!s) return go('#/seances', true);
  const gear = gearOf(s);
  view.innerHTML = header('Séance', { back: '#/seances', small: true, end: iconBtn('share:' + sid, 'Partager', 'share') }) + `
    <input class="title-in" data-f="titre" value="${esc(s.titre)}" placeholder="Titre de la séance" aria-label="Titre de la séance" maxlength="120" enterkeyhint="done">
    <div class="fields three">
      <label>Date<input type="date" data-f="date" value="${esc(s.date)}"></label>
      <label>Joueurs<input type="number" inputmode="numeric" min="0" max="99" data-f="joueurs" value="${s.joueurs || ''}"></label>
      <label>Durée visée<select data-f="but">${durOpts(s.but)}</select></label>
    </div>
    <div class="fields theme"><label>Thème<select data-f="theme">${opt('', 'Sans thème', s.theme)}${THEMES.map(k => opt(k, k, s.theme)).join('')}</select></label>
      <label>Âge<select data-f="age">${ageOpts(s.age)}</select></label></div>
    <div class="sum" id="sum"></div>
    <ol class="items" id="items"></ol><p class="hint" id="swipehint">Glisse un bloc vers la gauche pour le supprimer.</p>
    <div class="row">${btn('pick:' + sid, 'Exercice', 'primary grow', 'plus')}${btn('free:' + sid, 'Bloc libre', 'grow', 'plus')}</div>
    <div id="fill">${btn('fill:' + sid, s.items.length ? 'Autre proposition' : 'Proposer une séance', 'wide', 'turn')}</div>
    <div id="gear">${gear.length ? `<h2 class="group">Matériel</h2><ul class="chips-static">${gear.map(g => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}</div>
    <label class="group block">Notes<textarea data-f="notes" rows="3" placeholder="Remarques, présences, bilan">${esc(s.notes)}</textarea></label>
    <div class="row end">${btn('dup:' + sid, 'Dupliquer')}${btn('del:' + sid, 'Supprimer', 'danger')}</div>
    <div class="dock">${btn('goto:#/terrain/' + sid, 'Démarrer sur le terrain', 'primary big', 'play')}</div>`;
  drawItems(s);
  $('#fill').hidden = !s.theme;
  view.oninput = e => {
    const k = e.target.dataset.f;
    if (!k) return;
    if (k === 'theme') {
      if (!s.titre || s.titre === s.theme) $('.title-in').value = s.titre = e.target.value;
      $('#fill').hidden = !e.target.value;
    }
    s[k] = k === 'joueurs' || k === 'but' ? Math.max(0, Math.min(300, parseInt(e.target.value, 10) || 0)) : e.target.value;
    persist(s); drawSum(s);
  };
  cleanup = () => { view.oninput = null; };
}
function drawSum(s) {
  $('#sum').innerHTML = `<p><b>${total(s)}</b> min <span>${balance(s)}</span></p>${timeline(s)}`;
  $('.dock').hidden = $('#swipehint').hidden = !s.items.length;
}
function drawItems(s) {
  drawSum(s);
  let t = 0;
  $('#items').innerHTML = s.items.map(i => {
    const at = t; t += i.min;
    return `<li class="p-${partOf(i)}" data-id="${esc(i.id)}"><span class="bin" aria-hidden="true">Supprimer</span><div class="slide"><span class="grip" title="Glisser pour déplacer">${ic('grip')}</span><button type="button" data-a="item:${s.id}:${esc(i.id)}"><span class="at">${at}'</span><span class="nm">${esc(itemName(i))}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span><b>${i.min} min</b></button></div></li>`;
  }).join('') || '<li class="none">Ajoute un premier exercice depuis la bibliothèque.</li>';
  $$('#items .grip').forEach(g => { g.onpointerdown = e => dragItem(e, s); });
  $$('#items .slide').forEach(d => swipeItem(d, s));
}
// Glisser un bloc vers la gauche le supprime ; en dessous du seuil, il revient en place.
function swipeItem(el, s) {
  let g = null, swiped = false;
  const li = el.parentElement;
  el.onpointerdown = e => {
    swiped = false;
    if (g || e.target.closest('.grip') || (e.pointerType === 'mouse' && e.button)) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, on: false };
  };
  el.onpointermove = e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; }
      if (dx > -10 || Math.abs(dx) < Math.abs(dy)) return;
      g.on = swiped = true;
      el.setPointerCapture(e.pointerId);
      li.classList.add('swipe');
    }
    g.dx = Math.min(0, dx);
    el.style.transform = `translateX(${g.dx}px)`;
    li.classList.toggle('armed', -g.dx > el.offsetWidth * .4);
  };
  const end = e => {
    if (!g || e.pointerId !== g.id) return;
    const { dx, on, t } = g, fast = -dx > 60 && -dx / (e.timeStamp - t) > .6;
    g = null;
    if (!on) return;
    li.classList.remove('swipe');
    if (e.type === 'pointerup' && (fast || -dx > el.offsetWidth * .4)) {
      li.classList.add('armed');
      el.style.transform = 'translateX(-100%)';
      setTimeout(() => A.rm(s.id, li.dataset.id), 160);
    } else { el.style.transform = ''; li.classList.remove('armed'); }
  };
  el.onpointerup = el.onpointercancel = end;
  // Le relâchement d'un glissement ne doit pas ouvrir le bloc.
  li.addEventListener('click', e => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; } }, true);
}
function dragItem(e, s) {
  if (e.pointerType === 'mouse' && e.button) return;
  e.preventDefault();
  const li = e.currentTarget.closest('li'), lis = $$('#items li'), from = lis.indexOf(li), g = e.currentTarget;
  const boxes = lis.map(l => ({ top: l.offsetTop, h: l.offsetHeight })), y0 = e.clientY + scrollY, step = boxes[from].h + 8;
  let to = from;
  g.setPointerCapture(e.pointerId);
  li.classList.add('drag');
  g.onpointermove = ev => {
    if (ev.clientY < 90) scrollBy(0, -9); else if (ev.clientY > innerHeight - 130) scrollBy(0, 9);
    const dy = ev.clientY + scrollY - y0, mid = boxes[from].top + boxes[from].h / 2 + dy;
    li.style.transform = `translateY(${dy}px)`;
    to = boxes.filter((b, i) => i !== from && b.top + b.h / 2 < mid).length;
    lis.forEach((l, i) => { if (l !== li) l.style.transform = i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; });
  };
  g.onpointerup = g.onpointercancel = ev => {
    if (ev.type === 'pointerup' && to !== from) { s.items.splice(to, 0, s.items.splice(from, 1)[0]); persist(s); }
    drawItems(s);
  };
}
function itemSheet(sid, iid) {
  const s = getSession(sid), k = s.items.findIndex(i => i.id === iid), i = s.items[k], x = getEx(i.ex), b = boardOf(x);
  sheet(esc(itemName(i)), `
    ${x ? '' : `<label class="block">Nom du bloc<input data-i="nom" value="${esc(i.nom)}" maxlength="120"></label>`}
    <div class="stepper" role="group" aria-label="Durée"><button type="button" data-a="min:${sid}:${iid}:-5">−5</button><button type="button" data-a="min:${sid}:${iid}:-1">−1</button><output id="imin">${i.min} min</output><button type="button" data-a="min:${sid}:${iid}:1">+1</button><button type="button" data-a="min:${sid}:${iid}:5">+5</button></div>
    <label class="block">Note pour cette séance<textarea data-i="note" rows="2" placeholder="Groupes, consignes, points à surveiller">${esc(i.note)}</textarea></label>
    <div class="row">${btn(`move:${sid}:${iid}:-1`, 'Monter', 'grow')}${btn(`move:${sid}:${iid}:1`, 'Descendre', 'grow')}${btn(`rm:${sid}:${iid}`, 'Supprimer', 'grow danger')}</div>
    ${b ? boardSvg(b) + LEGEND : ''}${x ? facts(x) + sections(x, 'h3') + btn('goto:#/exo/' + x.id, 'Ouvrir la fiche', 'wide') : ''}`);
  $('#sheet').oninput = e => { const f = e.target.dataset.i; if (f) { i[f] = e.target.value; persist(s); drawItems(s); } };
}

/* ---------- Bibliothèque ---------- */
const F = { q: '', part: '', skill: '', age: '', mine: '' };
const SKILLS = [...THEMES, ...EXTRAS];
function matches() {
  const words = norm(F.q).split(/\s+/).filter(Boolean);
  return store.allExercises().filter(x => {
    if (F.part && x.part !== F.part) return false;
    if (F.skill && !x.skills.includes(F.skill)) return false;
    if (!store.fitsAge(x, F.age)) return false;
    if (F.mine === 'fav' && !S.favoris.includes(x.id)) return false;
    if (F.mine === 'perso' && !x.perso) return false;
    if (!words.length) return true;
    const t = norm([x.id, x.nom, x.theme, x.joueurs, x.materiel, x.deroulement, ...x.skills].join(' '));
    return words.every(w => t.includes(w));
  });
}
const thumb = x => { const b = boardOf(x); return b ? boardSvg(b, 'thumb', '') : `<span class="pitch thumb blank" aria-hidden="true"></span>`; };
function rows(sid) {
  const l = matches(), s = sid && getSession(sid);
  $('#count').textContent = plural(l.length, 'exercice');
  // Les titres de partie n'apparaissent que si plusieurs parties sont mélangées ; les fiches perso sont rangées avec les autres.
  const order = Object.keys(PARTS);
  l.sort((a, b) => order.indexOf(a.part) - order.indexOf(b.part));
  $('#rows').innerHTML = l.map((x, i) => {
    const sep = !F.part && x.part !== l[i - 1]?.part ? `<li class="sep"><h2>${PARTS[x.part]}</h2><span>${l.filter(o => o.part === x.part).length}</span></li>` : '';
    const n = s ? s.items.filter(i => i.ex === x.id).length : 0;
    return `${sep}<li class="p-${x.part}"><a href="#/exo/${x.id}${sid ? '/' + sid : ''}">${thumb(x)}<span class="nm"><strong>${esc(x.nom)}</strong><small>${x.min} min, ${x.age[0]} à ${x.age[1]} ans</small>${x.skills.length && !F.skill ? `<small>${esc(x.skills[0])}${x.skills.length > 1 ? ` + ${x.skills.length - 1}` : ''}</small>` : ''}</span></a>${s ? iconBtn(`add:${sid}:${x.id}`, `Ajouter ${x.nom}`, n ? 'check' : 'plus', n ? 'done' : '') : S.favoris.includes(x.id) ? `<span class="fav" title="Favori">${ic('star')}</span>` : ''}</li>`;
  }).join('') || '<li class="none">Aucun exercice ne correspond. Enlève un filtre ou change la recherche.</li>';
}
function library(sid) {
  return `<input type="search" id="q" value="${esc(F.q)}" placeholder="Chercher : passe, 3 c 1, cerceaux" aria-label="Chercher un exercice" enterkeyhint="search">
    <div class="chips" role="group" aria-label="Partie de séance">${[['', 'Tous'], ...Object.entries(PARTS)].map(([k, l]) => `<button type="button" class="chip p-${k || '0'}" data-a="part:${k}" aria-pressed="${F.part === k}">${l}</button>`).join('')}</div>
    <div class="fields lib"><label>Thème<select data-l="skill">${opt('', 'Tous', F.skill)}${THEMES.map(k => opt(k, k, F.skill)).join('')}<optgroup label="En complément">${EXTRAS.map(k => opt(k, k, F.skill)).join('')}</optgroup></select></label>
    <label>Âge<select data-l="age">${ageOpts(F.age)}</select></label>
    <label>Liste<select data-l="mine">${opt('', 'Toute', F.mine)}${opt('fav', 'Favoris', F.mine)}${opt('perso', 'Mes exercices', F.mine)}</select></label></div>
    <p class="count" id="count" aria-live="polite"></p><ul class="rows" id="rows"></ul>`;
}
function bindLibrary(sid) {
  rows(sid);
  view.oninput = e => { if (e.target.id === 'q') F.q = e.target.value; else if (e.target.dataset.l) F[e.target.dataset.l] = e.target.value; else return; rows(sid); };
  libSid = sid;
  cleanup = () => { view.oninput = null; libSid = ''; };
}
let libSid = '';
function vLibrary() { view.innerHTML = header('Exercices', { end: btn('goto:#/exoform/nouveau', 'Créer', '', 'plus') }) + library(); bindLibrary(''); }
function vPick(sid) {
  const s = getSession(sid);
  if (!s) return go('#/seances', true);
  view.innerHTML = header('Ajouter des exercices', { back: '#/seance/' + sid, small: true, end: btn('back:#/seance/' + sid, 'Terminé', 'primary') }) + `<div class="sum" id="picksum"></div>` + library(sid);
  bindLibrary(sid); pickSum(s);
}
const pickSum = s => { const p = $('#picksum'); if (p) p.innerHTML = `<p><b>${total(s)}</b> min <span>${balance(s)}</span></p>${timeline(s)}`; };

function vExercise(xid, sid) {
  const x = getEx(xid);
  if (!x) return go('#/exos', true);
  const b = boardOf(x), fav = S.favoris.includes(xid);
  view.innerHTML = header(PARTS[x.part], { back: sid ? '#/ajouter/' + sid : '#/exos', small: true, end: iconBtn('fav:' + xid, 'Favori', 'star', fav ? 'on' : '', `aria-pressed="${fav}"`) }) + `
    <h2 class="exo-name p-${x.part}">${esc(x.nom)}</h2>
    <p class="exo-meta"><b>${x.min} min</b> ${x.age[0]} à ${x.age[1]} ans${x.theme ? '. ' + esc(x.theme) : ''}</p>
    ${x.skills.length ? `<ul class="chips-static themes" aria-label="Thèmes">${x.skills.map(k => `<li>${esc(k)}</li>`).join('')}</ul>` : ''}
    ${b ? boardSvg(b) + LEGEND + (x.perso || S.schemas[xid] ? '' : '<p class="hint">Schéma proposé par l’app, à adapter à ton terrain.</p>') : ''}
    ${facts(x)}${sections(x)}
    ${x.duree ? `<p class="hint">Durée conseillée : ${esc(x.duree)}</p>` : ''}
    <div class="row wrap">${btn('goto:#/tableau/exo/' + xid, b ? 'Modifier le schéma' : 'Dessiner un schéma')}${S.schemas[xid] ? btn('resetd:' + xid, 'Schéma d’origine') : ''}${btn('copyx:' + xid, x.perso ? 'Dupliquer' : 'Copier et adapter')}${x.perso ? btn('goto:#/exoform/' + xid, 'Modifier la fiche') : ''}${store.isRemoved(xid) ? btn('putx:' + xid, 'Remettre dans la banque') : btn('delx:' + xid, 'Supprimer', 'danger', 'trash')}</div>
    <div class="dock">${sid && getSession(sid) ? btn(`addback:${sid}:${xid}`, 'Ajouter à la séance', 'primary big', 'plus') : btn('addto:' + xid, 'Ajouter à une séance', 'primary big', 'plus')}</div>`;
}
function vExerciseForm(xid) {
  const isNew = xid === 'nouveau', x = isNew ? { nom: '', part: 'A', min: 15, age: [8, 12], skills: [], gear: [] } : S.perso.find(e => e.id === xid);
  if (!x) return go('#/exos', true);
  const area = (k, l, r = 2) => `<label class="block">${l}<textarea name="${k}" rows="${r}">${esc(x[k])}</textarea></label>`;
  const gears = [...new Set(EXERCISES.flatMap(e => e.gear))];
  const checks = (n, all, cur) => `<div class="checks">${all.map(v => `<label><input type="checkbox" name="${n}" value="${esc(v)}"${cur.includes(v) ? ' checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div>`;
  view.innerHTML = header(isNew ? 'Nouvel exercice' : 'Modifier l’exercice', { back: isNew ? '#/exos' : '#/exo/' + xid, small: true }) + `<form id="xf">
    <label class="block">Nom<input name="nom" required maxlength="120" value="${esc(x.nom)}"></label>
    <div class="fields two"><label>Partie<select name="part">${Object.entries(PARTS).map(([k, l]) => `<option value="${k}"${k === x.part ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>Durée (min)<input name="min" type="number" inputmode="numeric" min="1" max="180" value="${x.min}"></label>
    <label>Âge minimum<input name="a0" type="number" inputmode="numeric" min="5" max="18" value="${x.age[0]}"></label><label>Âge maximum<input name="a1" type="number" inputmode="numeric" min="5" max="18" value="${x.age[1]}"></label></div>
    ${area('deroulement', 'Déroulement', 5)}${area('joueurs', 'Joueurs')}${area('terrain', 'Terrain', 1)}${area('variantes', 'Variantes')}${area('coaching', 'Coaching')}
    <fieldset><legend>Thèmes</legend>${checks('skills', SKILLS, x.skills)}</fieldset><fieldset><legend>Matériel</legend>${checks('gear', gears, x.gear)}</fieldset>
    <button class="btn primary big wide"><span>Enregistrer</span></button></form>`;
  $('#xf').onsubmit = e => {
    e.preventDefault();
    const d = new FormData(e.target), g = k => d.get(k), a = [+g('a0') || 8, +g('a1') || 12].sort((p, q) => p - q);
    const n = store.cleanExercise({ ...x, id: isNew ? 'u' + uid() : xid, nom: g('nom').trim(), part: g('part'), min: g('min'), age: a, skills: d.getAll('skills'), gear: d.getAll('gear'), materiel: d.getAll('gear').join(', '),
      deroulement: g('deroulement'), joueurs: g('joueurs'), terrain: g('terrain'), variantes: g('variantes'), coaching: g('coaching') });
    const i = S.perso.findIndex(p => p.id === n.id);
    if (i < 0) S.perso.unshift(n); else S.perso[i] = n;
    persist(n); go('#/exo/' + n.id, true); toast('Exercice enregistré');
  };
}

/* ---------- Tableau ---------- */
function vBoards() {
  view.innerHTML = header('Tableau', { end: btn('goto:#/tableau/nouveau', 'Nouveau', 'primary', 'plus') }) + (S.tableaux.length
    ? `<ul class="boards">${[...S.tableaux].sort((a, b) => b.maj - a.maj).map(t => `<li><a href="#/tableau/${t.id}">${boardSvg(t.board, '', '')}<strong>${esc(t.nom || 'Sans nom')}</strong></a></li>`).join('')}</ul>`
    : '<div class="empty"><p>Aucun schéma enregistré.</p><p>Place des joueurs, des plots et des buts, puis trace les passes et les courses au doigt.</p></div>');
}
function vBoardEditor(tid, xid) {
  const x = tid === 'exo' ? getEx(xid) : null;
  let t = x ? null : S.tableaux.find(b => b.id === tid);
  if (tid === 'exo' ? !x : tid !== 'nouveau' && !t) return go('#/tableaux', true);
  const start = x ? boardOf(x) || emptyBoard() : t ? t.board : emptyBoard();
  view.innerHTML = `<div class="ed"><header class="bar">${iconBtn('back:' + (x ? '#/exo/' + xid : '#/tableaux'), 'Retour', 'back')}${x ? `<h1 class="small">${esc(x.nom)}</h1>` : `<input id="bn" aria-label="Nom du schéma" placeholder="Nom du schéma" maxlength="120" value="${esc(t?.nom || '')}">`}<div class="bar-end">${iconBtn('ed:undo', 'Annuler', 'undo')}${iconBtn('ed:redo', 'Rétablir', 'redo')}${iconBtn('ed:menu', 'Options du schéma', 'plusmenu')}</div></header>
    <div class="ed-stage"><svg id="ed" class="pitch" aria-label="Schéma à modifier" font-family="-apple-system,Segoe UI,Arial,sans-serif"></svg></div>
    <div class="ed-sel" id="edsel" aria-live="polite"></div>
    <div class="ed-tools" role="toolbar" aria-label="Outils">${TOOLS.map(([k, l]) => `<button type="button" data-a="tool:${k}">${toolIcon(k)}<span>${l}</span></button>`).join('')}</div></div>`;
  const store2 = b => {
    if (x) { if (x.perso) { x.board = b; persist(x); } else { S.schemas[xid] = b; persist({}); } return; }
    if (!t) { t = { id: uid(), nom: $('#bn').value, maj: 0, board: b }; S.tableaux.push(t); history.replaceState(null, '', '#/tableau/' + t.id); lastHash = location.hash; }
    t.board = b; t.nom = $('#bn').value; persist(t);
  };
  const HINT = { move: 'Touche un élément pour le déplacer ou le modifier.', P: 'Trace la passe ou le tir au doigt.', D: 'Trace la conduite de balle au doigt.', R: 'Trace la course au doigt.', L: 'Trace la ligne au doigt.', Z: 'Glisse d’un coin à l’autre pour délimiter la zone.' };
  // La géométrie s'adapte à la place disponible.
  const fit = () => {
    const st = $('.ed-stage'), sv = $('#ed'); if (!st) return;
    const [, , w, h] = sv.getAttribute('viewBox').split(' ').map(Number), k = Math.min(st.clientWidth / w, st.clientHeight / h);
    sv.style.width = w * k + 'px'; sv.style.height = h * k + 'px';
  };
  editor = mountEditor($('#ed'), start, (st, changed) => {
    fit();
    if (changed) store2(structuredClone(st.board));
    $$('.ed-tools button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === 'tool:' + st.tool));
    $('[data-a="ed:undo"]').disabled = !st.canUndo; $('[data-a="ed:redo"]').disabled = !st.canRedo;
    const el = st.sel;
    if (el && $('#edlab') && document.activeElement === $('#edlab')) return;
    $('#edsel').innerHTML = el ? `${el.t === 'p' ? `<label>Lettre ou numéro <input id="edlab" maxlength="2" autocomplete="off" value="${esc(el.n)}"></label>` : ''}${el.t === 'g' ? btn('ed:turn', 'Tourner', '', 'turn') : ''}${btn('ed:remove', 'Supprimer', 'danger', 'trash')}` : `<p>${HINT[st.tool] || 'Touche le terrain pour placer l’élément.'}</p>`;
  });
  view.onchange = e => { if (e.target.id === 'edlab') { const v = e.target.value; e.target.blur(); editor.label(v); } };
  view.oninput = e => { if (e.target.id === 'bn' && t) { t.nom = e.target.value; persist(t); } };
  addEventListener('resize', fit);
  document.addEventListener('keydown', edKeys);
  cleanup = () => { removeEventListener('resize', fit); document.removeEventListener('keydown', edKeys); view.onchange = view.oninput = null; editor = null; };
  edCtx = { x, get t() { return t; } };
}
let editor = null, edCtx = null;
function edKeys(e) {
  if (e.target.matches?.('input,textarea') || $('#sheet').open) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); editor.remove(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? editor.redo() : editor.undo(); }
}
function editorMenu() {
  const bg = editor.board.bg;
  sheet('Options du schéma', `<p class="group">Fond</p><div class="row">${[['vide', 'Herbe'], ['terrain', 'Terrain'], ['demi', 'Demi-terrain']].map(([k, l]) => `<button type="button" class="chip" data-a="edbg:${k}" aria-pressed="${bg === k}">${l}</button>`).join('')}</div>
    <div class="menu">${btn('ed:rotate', 'Tourner le terrain', 'wide', 'turn')}${btn('ed:png', 'Partager l’image', 'wide', 'share')}${edCtx.x ? '' : btn('ed:toexo', 'Créer un exercice avec ce schéma', 'wide', 'plus')}${btn('ed:clear', 'Tout effacer', 'wide danger', 'trash')}${edCtx.t ? btn('ed:delete', 'Supprimer ce schéma', 'wide danger', 'trash') : ''}</div>`);
}

/* ---------- Mode terrain ---------- */
let audio = null, lock = null;
const mmss = ms => { const s = Math.ceil(Math.abs(ms) / 1000); return `${ms < 0 ? '+' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const left = () => (S.run.fin ? S.run.fin - Date.now() : S.run.reste);
async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.body.classList.contains('r-terrain')) keepAwake(); });
function beep() {
  navigator.vibrate?.([300, 150, 300]);
  if (!audio) return;
  audio.resume?.();
  [0, .35, .7].forEach(d => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
    o.type = 'square'; o.frequency.value = 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.4, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .26);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .28);
  });
}
function setStep(s, i) { S.run = { sid: s.id, i, reste: s.items[i].min * 6e4, fin: 0, bip: false }; save(); }
function vField(sid) {
  const s = getSession(sid);
  if (!s || !s.items.length) return go(s ? '#/seance/' + sid : '#/seances', true);
  if (S.run?.sid !== sid || S.run.i >= s.items.length) setStep(s, 0);
  const { i } = S.run, it = s.items[i], x = getEx(it.ex), b = boardOf(x), nx = s.items[i + 1];
  view.innerHTML = `<div class="field p-${partOf(it)}"><header class="bar">${iconBtn('back:#/seance/' + sid, 'Quitter le mode terrain', 'close')}<h1 class="small">${i + 1} sur ${s.items.length}</h1><div class="bar-end">${btn('stop:' + sid, 'Terminer')}</div></header>
    ${timeline(s, i)}<h2 class="exo-name">${esc(itemName(it))}</h2>
    <div class="clock" id="clock" role="timer"></div>
    <div class="ctrl">${iconBtn(`step:${sid}:-1`, 'Exercice précédent', 'prev', '', i ? '' : 'disabled')}<button type="button" class="tm" data-a="tmin:-1" aria-label="Enlever une minute">−1</button><button type="button" class="play" data-a="toggle" id="play"></button><button type="button" class="tm" data-a="tmin:1" aria-label="Ajouter une minute">+1</button>${iconBtn(`step:${sid}:1`, 'Exercice suivant', 'next', '', nx ? '' : 'disabled')}</div>
    <p class="nextup">${nx ? `Ensuite : ${esc(itemName(nx))}, ${nx.min} min` : 'Dernier bloc de la séance'}</p>
    ${it.note ? `<p class="note">${esc(it.note)}</p>` : ''}${b ? boardSvg(b) + LEGEND : ''}${x ? sections(x, 'h3') + facts(x) : ''}</div>`;
  const tick = () => {
    const ms = left(), c = $('#clock');
    c.textContent = mmss(ms); c.classList.toggle('over', ms < 0);
    const label = S.run.fin ? 'Pause' : 'Démarrer';
    if ($('#play').getAttribute('aria-label') !== label) { $('#play').setAttribute('aria-label', label); $('#play').innerHTML = ic(S.run.fin ? 'pause' : 'play'); }
    if (ms <= 0 && !S.run.bip && S.run.fin) { S.run.bip = true; save(); beep(); }
  };
  tick();
  const h = setInterval(tick, 200);
  fieldTick = tick;
  keepAwake();
  cleanup = () => { clearInterval(h); fieldTick = null; lock?.release?.().catch(() => {}); lock = null; };
}
let fieldTick = null;

/* ---------- Partage, impression, réglages ---------- */
const link = code => location.origin + location.pathname + '#/partage/' + code;
const summary = s => [`${s.titre || 'Entraînement'}${s.date ? ', ' + frDate(s.date) : ''}`, `${total(s)} min, ${plural(s.joueurs, 'joueur')}`, '', ...s.items.map(i => `${i.min} min : ${itemName(i)}${i.note ? ` (${i.note})` : ''}`), ...(gearOf(s).length ? ['', 'Matériel : ' + gearOf(s).join(', ')] : [])].join('\n');
async function send(data, copyText, done) {
  if (navigator.share && (!data.files || navigator.canShare?.(data))) { try { await navigator.share(data); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  if (data.files) { const a = document.createElement('a'); a.href = URL.createObjectURL(data.files[0]); a.download = data.files[0].name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true; }
  try { await navigator.clipboard.writeText(copyText); toast(done); } catch { sheet('Copier', `<textarea rows="8" readonly>${esc(copyText)}</textarea>`); $('#sheet textarea').select(); }
}
let shareUrl = '';
async function shareSheet(sid) {
  const s = getSession(sid);
  shareUrl = link(await store.shareCode(s));
  sheet('Partager la séance', `<div class="menu">${btn('sendlink:' + sid, 'Envoyer le lien', 'wide primary', 'share')}${btn('sendtext:' + sid, 'Envoyer le résumé en texte', 'wide')}${btn('print:' + sid, 'Imprimer ou enregistrer en PDF', 'wide')}</div><p class="hint">Le lien contient toute la séance, avec les fiches et les schémas que tu as créés. La personne peut l’ajouter à ses propres séances.</p>`);
}
function printSession(sid) {
  const s = getSession(sid);
  $('#print').innerHTML = `<h1>${esc(s.titre || 'Entraînement')}</h1><p>${esc(frDate(s.date))}, ${total(s)} min, ${plural(s.joueurs, 'joueur')}</p>${gearOf(s).length ? `<p><b>Matériel :</b> ${esc(gearOf(s).join(', '))}</p>` : ''}${s.notes ? `<p>${esc(s.notes)}</p>` : ''}
    ${s.items.map((i, k) => { const x = getEx(i.ex), b = boardOf(x); return `<article><h2>${k + 1}. ${esc(itemName(i))} <span>${i.min} min</span></h2>${i.note ? `<p><b>${esc(i.note)}</b></p>` : ''}${b ? boardSvg(b) : ''}${x ? facts(x) + sections(x, 'h3') : ''}</article>`; }).join('')}`;
  closeSheet();
  const old = document.title; document.title = s.titre || 'Entraînement';
  setTimeout(() => { print(); document.title = old; }, 80);
}
let shared = null;
async function vShared(code) {
  view.innerHTML = header('Séance reçue', { back: '#/seances', small: true });
  try { shared = await store.readCode(code || ''); } catch { view.innerHTML += '<div class="empty"><p>Ce lien est incomplet ou abîmé.</p><p>Demande à la personne de te le renvoyer.</p></div>'; return; }
  const { s, perso } = shared, find = id => perso.find(x => x.id === id) || getEx(id);
  view.innerHTML += `<h2 class="exo-name">${esc(s.titre || 'Séance sans titre')}</h2><p class="exo-meta">${esc(frDate(s.date))}. <b>${total(s)} min</b>, ${plural(s.joueurs, 'joueur')}</p>
    <ol class="items plain">${s.items.map(i => `<li class="p-${find(i.ex)?.part || 'X'}"><div><span class="nm">${esc(itemName(i, find))}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span><b>${i.min} min</b></div></li>`).join('')}</ol>
    ${matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '' : `<p class="hint">Si l’app est déjà sur ton écran d’accueil : copie ce lien, ouvre l’app, puis va dans Plus et touche « Ajouter une séance reçue ».</p>${btn('copyhere', 'Copier le lien', 'wide')}`}
    <div class="dock">${btn('import', 'Ajouter à mes séances', 'primary big', 'plus')}</div>`;
}
function vMore() {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const n = S.seances.length + S.perso.length + S.tableaux.length, gone = store.removedExercises().length;
  view.innerHTML = header('Plus') + `
    ${installed ? '' : '<section class="panel"><h2>Installer sur l’iPhone</h2><ol><li>Ouvre cette page dans Safari.</li><li>Touche le bouton Partager.</li><li>Choisis « Sur l’écran d’accueil ».</li></ol><p class="hint">Fais-le avant de créer tes séances : l’app installée garde ses propres données, séparées de Safari.</p></section>'}
    <section class="panel"><h2>Sauvegarde</h2><p>Tes données restent sur cet appareil. ${S.sauvegarde ? `Dernière sauvegarde : ${new Date(S.sauvegarde).toLocaleDateString('fr-CH')}.` : n ? 'Aucune sauvegarde pour l’instant.' : ''}</p><div class="row wrap">${btn('backup', 'Enregistrer une sauvegarde', 'primary')}<label class="btn"><span>Restaurer</span><input type="file" id="rest" accept=".json,application/json" class="vh"></label></div></section>
    <section class="panel"><h2>Séance reçue</h2><label class="block">Lien de partage<input id="lnk" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="Colle le lien ici"></label>${btn('paste', 'Ajouter une séance reçue')}</section>
    <section class="panel"><h2>Affichage</h2><div class="row" role="group" aria-label="Thème">${[['', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, l]) => `<button type="button" class="chip" data-a="theme:${k}" aria-pressed="${S.theme === k}">${l}</button>`).join('')}</div></section>
    ${gone ? `<section class="panel"><h2>Exercices supprimés</h2><p>${plural(gone, 'exercice')} hors de la banque.</p><div class="row">${btn('gone', 'Voir et remettre')}</div></section>` : ''}`;
  view.onchange = async e => {
    if (e.target.id !== 'rest' || !e.target.files[0]) return;
    try { const c = store.restore(await e.target.files[0].text()); render(); toast(c ? `${plural(c, 'élément')} restauré${c > 1 ? 's' : ''}` : 'Tout était déjà à jour'); } catch { toast('Ce fichier n’est pas une sauvegarde de l’app.'); }
  };
  cleanup = () => { view.onchange = null; };
}
const applyTheme = () => { if (S.theme) document.documentElement.dataset.theme = S.theme; else delete document.documentElement.dataset.theme; };

/* ---------- Actions ---------- */
const A = {
  back: (...h) => back(h.join(':')), goto: (...h) => go(h.join(':')), close: closeSheet,
  undo() { const f = undoFn; undoFn = null; $('#toast').classList.remove('on'); f?.(); },
  new() {
    const l = [...S.seances].sort((a, b) => b.maj - a.maj)[0] || { but: 90, joueurs: 12, age: '' };
    sheet('Nouvelle séance', `<form id="nf"><fieldset><legend>Thème</legend><div class="checks">${['', ...THEMES].map(k => `<label><input type="radio" name="theme" value="${esc(k)}"${k ? '' : ' checked'}><span>${esc(k || 'Sans thème')}</span></label>`).join('')}</div></fieldset>
      <div class="fields three"><label>Durée<select name="but">${durOpts(l.but)}</select></label><label>Joueurs<input name="joueurs" type="number" inputmode="numeric" min="0" max="99" value="${l.joueurs || ''}"></label><label>Âge<select name="age">${ageOpts(l.age)}</select></label></div>
      <div class="menu"><button class="btn primary big wide" value="1" id="nfgo" disabled><span>Proposer une séance</span></button><button class="btn wide" value=""><span>Commencer vide</span></button></div></form>`);
    $('#nf').onchange = () => { $('#nfgo').disabled = !new FormData($('#nf')).get('theme'); };
    $('#nf').onsubmit = e => {
      e.preventDefault();
      const g = k => new FormData(e.target).get(k), s = store.newSession({ date: today(), titre: g('theme'), theme: g('theme'), but: g('but'), joueurs: g('joueurs'), age: g('age') });
      if (e.submitter?.value) store.propose(s);
      go('#/seance/' + s.id);
    };
  },
  fill(sid) {
    const s = getSession(sid), old = s.items, run = S.run;
    store.propose(s); refresh();
    if (old.length) toast('Exercices remplacés', () => { s.items = old; S.run = run; persist(s); refresh(); });
  },
  pick(sid) { const s = getSession(sid); Object.assign(F, { q: '', part: '', skill: s.theme, age: s.age, mine: '' }); go('#/ajouter/' + sid); },
  template(id) { go('#/seance/' + store.fromTemplate(id).id); toast('Séance créée depuis le modèle'); },
  free(sid) { const s = getSession(sid); store.addItem(s, '', 'Pause'); drawItems(s); itemSheet(sid, s.items.at(-1).id); },
  item: itemSheet,
  min(sid, iid, d) { const s = getSession(sid), i = s.items.find(o => o.id === iid); i.min = Math.max(1, Math.min(180, i.min + +d)); $('#imin').textContent = i.min + ' min'; persist(s); drawItems(s); },
  move(sid, iid, d) { const s = getSession(sid), k = s.items.findIndex(o => o.id === iid), to = k + +d; if (to < 0 || to >= s.items.length) return; s.items.splice(to, 0, s.items.splice(k, 1)[0]); persist(s); drawItems(s); closeSheet(); },
  rm(sid, iid) { const s = getSession(sid), k = s.items.findIndex(o => o.id === iid), [it] = k < 0 ? [] : s.items.splice(k, 1); if (!it) return; persist(s); refresh(); toast('Bloc supprimé', () => { s.items.splice(k, 0, it); persist(s); refresh(); }); },
  dup(sid) { const s = getSession(sid); go('#/seance/' + store.newSession({ ...structuredClone(s), titre: s.titre ? s.titre + ' (copie)' : '', date: '' }).id); toast('Séance dupliquée'); },
  del(sid) { const k = S.seances.findIndex(s => s.id === sid), [s] = S.seances.splice(k, 1), run = S.run; if (run?.sid === sid) S.run = null; save(); go('#/seances', true); toast('Séance supprimée', () => { S.seances.push(s); S.run = run; save(); render(); }); },
  part(p) { F.part = p || ''; $$('.chips .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.a === 'part:' + F.part)); rows(libSid); },
  add(sid, xid) { const s = getSession(sid); store.addItem(s, xid); rows(sid); pickSum(s); toast('Ajouté : ' + getEx(xid).nom); },
  addback(sid, xid) { store.addItem(getSession(sid), xid); toast('Ajouté : ' + getEx(xid).nom); back('#/ajouter/' + sid); },
  addto(xid) {
    const l = [...S.seances].sort((a, b) => b.maj - a.maj).slice(0, 12);
    sheet('Ajouter à une séance', `<div class="menu">${btn('addnew:' + xid, 'Nouvelle séance', 'wide primary', 'plus')}${l.map(s => `<button type="button" class="btn wide" data-a="addin:${s.id}:${xid}"><span>${esc(s.titre || 'Séance sans titre')}<small>${esc(frDate(s.date))}, ${total(s)} min</small></span></button>`).join('')}</div>`);
  },
  addin(sid, xid) { store.addItem(getSession(sid), xid); closeSheet(); toast('Ajouté à la séance'); },
  addnew(xid) { const s = store.newSession({ date: today() }); store.addItem(s, xid); go('#/seance/' + s.id); },
  fav(id) { S.favoris = S.favoris.includes(id) ? S.favoris.filter(f => f !== id) : [...S.favoris, id]; save(); const on = S.favoris.includes(id), b = $('[data-a="fav:' + id + '"]'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); toast(on ? 'Ajouté aux favoris' : 'Retiré des favoris'); },
  copyx(id) {
    const x = getEx(id), join = (...p) => p.filter(Boolean).join('\n');
    const n = store.cleanExercise({ ...x, id: '', nom: x.nom + ' (adapté)', maj: Date.now(), board: structuredClone(boardOf(x)), variantes: join(x.variantes, x.facile && 'Plus facile : ' + x.facile, x.dur && 'Plus dur : ' + x.dur), coaching: join(x.coaching, x.questions, x.attention && 'Attention : ' + x.attention, x.regles && 'Règles : ' + x.regles) });
    S.perso.unshift(n); save(); go('#/exoform/' + n.id);
  },
  delx(id) { store.setRemoved(id, true); back('#/exos'); toast('Exercice supprimé', () => { store.setRemoved(id, false); render(); }); },
  putx(id) { store.setRemoved(id, false); render(); toast('Exercice remis dans la banque'); },
  gone() { sheet('Exercices supprimés', `<div class="menu">${store.removedExercises().map(x => btn('ungone:' + x.id, 'Remettre « ' + esc(x.nom) + ' »', 'wide')).join('')}</div>`); },
  ungone(id) { store.setRemoved(id, false); render(); if (store.removedExercises().length) A.gone(); toast('Exercice remis dans la banque'); },
  resetd(id) { const b = S.schemas[id]; delete S.schemas[id]; save(); render(); toast('Schéma d’origine remis', () => { S.schemas[id] = b; save(); render(); }); },
  tool: t => editor.setTool(t), edbg(k) { editor.background(k); editorMenu(); },
  async ed(k) {
    if (k === 'menu') return editorMenu();
    if (k === 'png') { const blob = await boardPng(editor.board); return send({ files: [new File([blob], 'schema.png', { type: 'image/png' })] }); }
    if (k === 'toexo') { const n = store.cleanExercise({ nom: $('#bn').value || 'Nouvel exercice', part: 'A', min: 15, board: editor.board }); S.perso.unshift(n); save(); return go('#/exoform/' + n.id); }
    if (k === 'delete') { const { t } = edCtx; S.tableaux = S.tableaux.filter(b => b !== t); save(); go('#/tableaux', true); return toast('Schéma supprimé', () => { S.tableaux.push(t); save(); render(); }); }
    editor[k](); if (k === 'rotate' || k === 'clear') closeSheet();
  },
  toggle() {
    if (!audio) try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
    audio?.resume?.();
    const r = S.run;
    if (r.fin) { r.reste = r.fin - Date.now(); r.fin = 0; } else { r.fin = Date.now() + r.reste; if (r.reste > 0) r.bip = false; }
    save(); fieldTick();
  },
  tmin(d) { const r = S.run, ms = Math.max(0, left()) + d * 6e4, v = Math.max(1000, ms); if (r.fin) r.fin = Date.now() + v; else r.reste = v; r.bip = false; save(); fieldTick(); },
  step(sid, d) { const s = getSession(sid), i = S.run.i + +d; if (i < 0 || i >= s.items.length) return; setStep(s, i); render(); scrollTo(0, 0); },
  stop(sid) { S.run = null; save(); go('#/seance/' + sid, true); toast('Séance terminée'); },
  share: shareSheet,
  sendlink(sid) { return send({ title: getSession(sid).titre || 'Entraînement', url: shareUrl }, shareUrl, 'Lien copié'); },
  sendtext(sid) { const t = summary(getSession(sid)); return send({ text: t }, t, 'Résumé copié'); },
  print: printSession,
  copyhere: () => navigator.clipboard.writeText(location.href).then(() => toast('Lien copié'), () => toast('Copie impossible : copie l’adresse dans la barre de Safari.')),
  import() { const s = store.importShared(shared); go('#/seance/' + s.id, true); toast('Séance ajoutée'); },
  async paste() { try { const v = $('#lnk').value; await store.readCode(v); go('#/partage/' + v.trim().replace(/^[\s\S]*#\/partage\//, '').split(/\s/)[0]); } catch { toast('Ce n’est pas un lien de séance.'); } },
  async backup() {
    const f = new File([store.backup()], `seances-${today()}.json`, { type: 'application/json' });
    if (await send({ files: [f] })) { S.sauvegarde = Date.now(); save(); render(); }
  },
  theme(t) { S.theme = t || ''; save(); applyTheme(); render(); },
  reload() { waiting?.postMessage('skip'); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const [k, ...args] = b.dataset.a.split(':');
  A[k]?.(...args);
});

/* ---------- Démarrage ---------- */
store.load(); applyTheme();
lastHash = location.hash;
render();
navigator.storage?.persist?.().catch(() => {});
let waiting = null;
if ('serviceWorker' in navigator && !/[?&]nosw/.test(location.search)) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => { if (!w || !navigator.serviceWorker.controller) return; waiting = w; const t = $('#update'); t.hidden = false; };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
  }).catch(() => {});
}
