// Schémas de terrain : lecture de la notation courte, dessin en SVG, éditeur tactile.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = n => Math.round(n * 100) / 100;

export const size = b => (b.o === 'p' ? [100, 150] : [150, 100]);
export const emptyBoard = (o = 'p') => ({ o, bg: 'vide', e: [] });

export function parseDsl(s) {
  const e = [];
  for (const tok of String(s || '').split(/\s+/)) {
    const m = tok.match(/^([a-zA-Z])([-\d.,]*)(?::(.+))?$/);
    if (!m) continue;
    const [, t, nums, label] = m, n = nums.split(',').map(Number);
    if ('brjk'.includes(t)) e.push({ t: 'p', c: t, x: n[0], y: n[1], n: label || '' });
    else if ('och'.includes(t)) e.push({ t, x: n[0], y: n[1] });
    else if (t === 'g') e.push({ t, x: n[0], y: n[1], s: n[2], r: n[3] });
    else if (t === 'F' || t === 'Z') e.push({ t, x: n[0], y: n[1], w: n[2], h: n[3] });
    else if ('PDRL'.includes(t)) {
      const p = [];
      for (let i = 0; i + 1 < n.length; i += 2) p.push([n[i], n[i + 1]]);
      e.push({ t: 'l', k: t, p });
    }
  }
  return { o: 'l', bg: 'vide', e };
}

/* ---------- Dessin ---------- */
const COLORS = { b: ['#1553d1', '#fff'], r: ['#d62f2f', '#fff'], j: ['#ffd12e', '#1a1a1a'], k: ['#14181f', '#fff'] };

// Courbe régulière passant par les points donnés, échantillonnée finement.
function sample(p) {
  if (p.length < 3) {
    const [a, b] = p, n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.2)), out = [];
    for (let i = 0; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
    return out;
  }
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    const n = Math.max(3, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.2));
    for (let j = i ? 1 : 0; j <= n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(a => .5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  return out;
}

function lineSvg(el, sel) {
  if (!el.p || el.p.length < 2) return '';
  const pts = sample(el.p), end = pts[pts.length - 1];
  const halo = sel ? `<polyline points="${pts.map(q => f(q[0]) + ',' + f(q[1])).join(' ')}" fill="none" stroke="#ffd12e" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>` : '';
  if (el.k === 'L') return `${halo}<polyline points="${pts.map(q => f(q[0]) + ',' + f(q[1])).join(' ')}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".8" stroke-dasharray="2.4 1.8"/>`;
  let len = 0;
  const acc = pts.map((q, i) => (len += i ? Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0));
  const HEAD = Math.min(4.2, len * .6);
  let bi = pts.length - 1;
  while (bi > 0 && len - acc[bi] < HEAD) bi--;
  const base = pts[bi], ang = Math.atan2(end[1] - base[1], end[0] - base[0]);
  const body = pts.slice(0, bi + 1).map((q, i) => {
    if (el.k !== 'D') return q;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const fade = Math.min(1, acc[i] / 3, Math.max(0, (len - HEAD - acc[i]) / 3));
    const w = Math.sin(acc[i] * 1.05) * 1.5 * fade;
    return [q[0] - (b[1] - a[1]) / d * w, q[1] + (b[0] - a[0]) / d * w];
  });
  const color = el.k === 'P' ? '#fff' : el.k === 'D' ? '#ffd12e' : '#fff';
  const dash = el.k === 'R' ? ' stroke-dasharray="2.6 2"' : '';
  const hx = (d, w) => `${f(end[0] - Math.cos(ang) * d - Math.sin(ang) * w)},${f(end[1] - Math.sin(ang) * d + Math.cos(ang) * w)}`;
  return `${halo}<polyline points="${body.map(q => f(q[0]) + ',' + f(q[1])).join(' ')}" fill="none" stroke="${color}" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"${dash}/><polygon points="${f(end[0])},${f(end[1])} ${hx(HEAD, HEAD * .5)} ${hx(HEAD, -HEAD * .5)}" fill="${color}"/>`;
}

function elSvg(el, sel) {
  const ring = (x, y, r) => (sel ? `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="#ffd12e" fill-opacity=".35" stroke="#ffd12e" stroke-width=".8"/>` : '');
  switch (el.t) {
    case 'p': {
      const [bg, fg] = COLORS[el.c] || COLORS.b;
      const txt = el.n || (el.c === 'k' ? 'G' : el.c === 'j' ? 'J' : '');
      return `${ring(el.x, el.y, 7)}<circle cx="${f(el.x)}" cy="${f(el.y)}" r="4" fill="${bg}" stroke="#fff" stroke-width=".9"/>${txt ? `<text x="${f(el.x)}" y="${f(el.y + 1.65)}" text-anchor="middle" font-size="${txt.length > 1 ? 3.7 : 4.7}" font-weight="700" fill="${fg}">${esc(txt)}</text>` : ''}`;
    }
    case 'o': return `${ring(el.x, el.y, 4.5)}<circle cx="${f(el.x)}" cy="${f(el.y)}" r="1.75" fill="#fff" stroke="#14181f" stroke-width=".7"/>`;
    case 'c': return `${ring(el.x, el.y, 4.8)}<path d="M${f(el.x)} ${f(el.y - 2.2)}l2.3 4h-4.6z" fill="#ff8a1f" stroke="#7a3300" stroke-width=".45" stroke-linejoin="round"/>`;
    case 'h': return `${ring(el.x, el.y, 6.5)}<circle cx="${f(el.x)}" cy="${f(el.y)}" r="4" fill="none" stroke="#7fe3ff" stroke-width="1.1"/>`;
    case 'g': {
      const s = el.s || 14;
      return `<g transform="translate(${f(el.x)} ${f(el.y)}) rotate(${f(el.r || 0)})">${sel ? `<rect x="${-s / 2 - 2}" y="-7" width="${s + 4}" height="10" rx="2" fill="#ffd12e" fill-opacity=".35" stroke="#ffd12e" stroke-width=".8"/>` : ''}<path d="M${-s / 2} 0V-4H${s / 2}V0" fill="#fff" fill-opacity=".28" stroke="#fff" stroke-width=".6"/><path d="M${-s / 2} 0H${s / 2}" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></g>`;
    }
    case 'F': return `<rect x="${f(el.x)}" y="${f(el.y)}" width="${f(el.w)}" height="${f(el.h)}" fill="none" stroke="${sel ? '#ffd12e' : '#fff'}" stroke-opacity=".9" stroke-width="${sel ? 1.4 : .8}"/>`;
    case 'Z': return `<rect x="${f(el.x)}" y="${f(el.y)}" width="${f(el.w)}" height="${f(el.h)}" fill="#fff" fill-opacity=".14" stroke="${sel ? '#ffd12e' : '#fff'}" stroke-opacity=".9" stroke-width="${sel ? 1.2 : .7}" stroke-dasharray="2.4 1.8"/>`;
    case 'l': return lineSvg(el, sel);
  }
  return '';
}

function ground(b) {
  const [W, H] = size(b), long = Math.max(W, H), short = Math.min(W, H);
  let s = `<rect width="${W}" height="${H}" fill="#1c6b49"/>`;
  for (let i = 0; i < 10; i += 2) s += b.o === 'p' ? `<rect y="${i * 15}" width="${W}" height="15" fill="#fff" fill-opacity=".035"/>` : `<rect x="${i * 15}" width="15" height="${H}" fill="#fff" fill-opacity=".035"/>`;
  if (b.bg === 'terrain' || b.bg === 'demi') {
    // Dessiné en hauteur puis tourné si besoin.
    const full = b.bg === 'terrain', m = 6, w = short - 2 * m, h = long - 2 * m, cx = short / 2;
    const box = (y, dir) => `<path d="M${cx - 21} ${y}v${dir * 17}h42v${-dir * 17}M${cx - 11} ${y}v${dir * 7}h22v${-dir * 7}"/>`;
    const lines = `<rect x="${m}" y="${m}" width="${w}" height="${h}"/>${box(m, 1)}${full ? box(m + h, -1) + `<path d="M${m} ${long / 2}h${w}"/><circle cx="${cx}" cy="${long / 2}" r="12"/>` : `<path d="M${cx - 14} ${m + h}a14 14 0 0 1 28 0"/>`}`;
    s += `<g fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".7"${b.o === 'p' ? '' : ` transform="translate(150 0) rotate(90)"`}>${lines}</g>`;
  }
  return s;
}

const LAYER = { F: 0, Z: 0, g: 1, h: 2, l: 3, c: 4, p: 5, o: 6 };
export function inner(b, sel = -1) {
  const list = b.e.map((el, i) => [el, i]).sort((p, q) => (LAYER[p[0].t] ?? 9) - (LAYER[q[0].t] ?? 9) || p[1] - q[1]);
  let s = ground(b) + list.map(([el, i]) => elSvg(el, i === sel)).join('');
  const el = b.e[sel];
  if (el) for (const [x, y] of handles(el)) s += `<circle cx="${f(x)}" cy="${f(y)}" r="2.6" fill="#ffd12e" stroke="#14181f" stroke-width=".6"/>`;
  return s;
}
export function boardSvg(b, cls = '', label = 'Schéma de l’exercice') {
  const [W, H] = size(b);
  return `<svg class="pitch ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg" font-family="-apple-system,Segoe UI,Arial,sans-serif">${inner(b)}</svg>`;
}

const handles = el => (el.t === 'F' || el.t === 'Z' ? [[el.x + el.w, el.y + el.h]] : el.t === 'l' ? [el.p[0], el.p[el.p.length - 1]] : []);

export async function boardPng(b) {
  const [W, H] = size(b), k = 8;
  const url = URL.createObjectURL(new Blob([boardSvg(b).replace('<svg ', `<svg width="${W * k}" height="${H * k}" `)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = url; });
    const c = document.createElement('canvas');
    c.width = W * k; c.height = H * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(ok, 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- Géométrie de l'éditeur ---------- */
export function rotateBoard(b) {
  const toLand = b.o === 'p';
  // Quart de tour : hauteur -> largeur dans un sens, retour dans l'autre.
  const pt = ([x, y]) => (toLand ? [150 - y, x] : [y, 150 - x]);
  const da = toLand ? 90 : 270;
  return { ...b, o: toLand ? 'l' : 'p', e: b.e.map(el => {
    if (el.t === 'l') return { ...el, p: el.p.map(pt) };
    if (el.t === 'F' || el.t === 'Z') {
      const a = pt([el.x, el.y]), c = pt([el.x + el.w, el.y + el.h]);
      return { ...el, x: Math.min(a[0], c[0]), y: Math.min(a[1], c[1]), w: el.h, h: el.w };
    }
    const [x, y] = pt([el.x, el.y]);
    return el.t === 'g' ? { ...el, x, y, r: ((el.r || 0) + da) % 360 } : { ...el, x, y };
  }) };
}

function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}
function hit(b, x, y, tol) {
  let best = -1, score = Infinity;
  b.e.forEach((el, i) => {
    let d;
    if (el.t === 'l') { const p = sample(el.p); d = Math.min(...p.slice(1).map((q, j) => segDist(x, y, p[j], q))) + 1.5; }
    else if (el.t === 'F' || el.t === 'Z') {
      const { x: l, y: t, w, h } = el, c = [[l, t], [l + w, t], [l + w, t + h], [l, t + h]];
      d = Math.min(...c.map((q, j) => segDist(x, y, q, c[(j + 1) % 4]))) + 2;
    } else if (el.t === 'g') {
      const a = (el.r || 0) * Math.PI / 180, s = el.s / 2;
      d = Math.max(0, segDist(x, y, [el.x - Math.cos(a) * s, el.y - Math.sin(a) * s], [el.x + Math.cos(a) * s, el.y + Math.sin(a) * s]) - 2);
    } else d = Math.max(0, Math.hypot(x - el.x, y - el.y) - (el.t === 'o' ? 1.5 : 3.5));
    if (d <= tol && d < score) { best = i; score = d; }
  });
  return best;
}
function simplify(p, eps) {
  if (p.length < 3) return p;
  let k = 0, m = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = segDist(p[i][0], p[i][1], p[0], p[p.length - 1]); if (d > m) { m = d; k = i; } }
  return m <= eps ? [p[0], p[p.length - 1]] : [...simplify(p.slice(0, k + 1), eps).slice(0, -1), ...simplify(p.slice(k), eps)];
}

export const TOOLS = [
  ['move', 'Déplacer'], ['b', 'Bleu'], ['r', 'Rouge'], ['j', 'Joker'], ['k', 'Gardien'], ['o', 'Ballon'],
  ['P', 'Passe'], ['D', 'Conduite'], ['R', 'Course'], ['c', 'Plot'], ['h', 'Cerceau'], ['G', 'But'], ['g', 'Petit but'], ['Z', 'Zone'], ['L', 'Ligne'],
];
export function toolIcon(t) {
  const art = {
    move: '<path d="M8 4l11 10h-6.2l3.2 7-3 1.3-3.1-7L6 19.5z" fill="currentColor"/>',
    P: '', D: '', R: '', L: '',
  };
  if (t === 'move') return `<svg viewBox="0 0 26 26" aria-hidden="true">${art.move}</svg>`;
  const demo = { G: { t: 'g', x: 13, y: 15, s: 18, r: 0 }, g: { t: 'g', x: 13, y: 15, s: 10, r: 0 }, Z: { t: 'Z', x: 4, y: 6, w: 18, h: 14 },
    o: { t: 'o', x: 7, y: 7 }, c: { t: 'c', x: 7, y: 7 }, h: { t: 'h', x: 7, y: 7 } }[t]
    || ('PDRL'.includes(t) ? { t: 'l', k: t, p: [[3, 18], [23, 8]] } : { t: 'p', c: t, x: 7, y: 7, n: '' });
  const vb = ['o', 'c'].includes(t) ? '3 3 8 8' : ['b', 'r', 'j', 'k', 'h'].includes(t) ? '1 1 12 12' : '0 0 26 26';
  return `<svg class="on-grass" viewBox="${vb}" aria-hidden="true" font-family="Arial">${elSvg(demo)}</svg>`;
}

// Éditeur tactile. `onState` est appelé après chaque changement (sélection, annulation possible, contenu).
export function mountEditor(svg, board, onState) {
  let b = structuredClone(board), tool = 'move', sel = -1, drag = null;
  const undo = [], redo = [];
  const draw = () => {
    const [W, H] = size(b);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = inner(b, sel);
  };
  const state = () => ({ board: b, tool, sel: b.e[sel] || null, canUndo: undo.length > 0, canRedo: redo.length > 0 });
  const emit = changed => { draw(); onState(state(), changed); };
  const push = snap => { undo.push(snap); if (undo.length > 60) undo.shift(); redo.length = 0; };
  const change = fn => { push(JSON.stringify(b)); fn(); emit(true); };
  const clamp = (x, y) => { const [W, H] = size(b); return [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]; };
  const at = ev => {
    const r = svg.getBoundingClientRect(), [W, H] = size(b);
    return [(ev.clientX - r.left) / r.width * W, (ev.clientY - r.top) / r.height * H];
  };
  const tol = () => 14 / svg.getBoundingClientRect().width * size(b)[0];

  svg.onpointerdown = ev => {
    if (drag || (ev.pointerType === 'mouse' && ev.button)) return;
    ev.preventDefault();
    svg.setPointerCapture(ev.pointerId);
    const [x, y] = clamp(...at(ev)), snap = JSON.stringify(b);
    const cur = b.e[sel];
    if (cur) {
      const h = handles(cur).findIndex(p => Math.hypot(p[0] - x, p[1] - y) < tol());
      if (h >= 0) { drag = { id: ev.pointerId, mode: 'handle', h, snap }; return; }
    }
    if ('PDRL'.includes(tool)) { drag = { id: ev.pointerId, mode: 'line', pts: [[x, y]], snap }; sel = -1; emit(false); return; }
    if (tool === 'Z') { drag = { id: ev.pointerId, mode: 'zone', from: [x, y], snap }; sel = -1; emit(false); return; }
    const i = hit(b, x, y, tool === 'move' ? tol() : tol() * .3);
    if (i >= 0) {
      sel = i;
      drag = { id: ev.pointerId, mode: 'move', from: [x, y], orig: structuredClone(b.e[i]), snap };
    } else if (tool === 'move') sel = -1;
    else {
      const [W, H] = size(b);
      const el = tool === 'G' || tool === 'g'
        ? { t: 'g', x, y, s: tool === 'G' ? 22 : 11, r: [[y, 0], [W - x, 90], [H - y, 180], [x, 270]].sort((p, q) => p[0] - q[0])[0][1] }
        : 'brjk'.includes(tool) ? { t: 'p', c: tool, x, y, n: '' } : { t: tool, x, y };
      b.e.push(el); sel = b.e.length - 1;
      drag = { id: ev.pointerId, mode: 'move', from: [x, y], orig: structuredClone(el), snap, moved: true };
    }
    emit(false);
  };
  svg.onpointermove = ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const [x, y] = clamp(...at(ev));
    if (drag.mode === 'line') {
      const last = drag.pts[drag.pts.length - 1];
      if (Math.hypot(x - last[0], y - last[1]) > 1) drag.pts.push([x, y]);
      draw();
      if (drag.pts.length > 1) svg.insertAdjacentHTML('beforeend', lineSvg({ t: 'l', k: tool, p: simplify(drag.pts, 1.6) }));
      return;
    }
    if (drag.mode === 'zone') {
      const [a, c] = drag.from;
      drag.z = { t: 'Z', x: Math.min(a, x), y: Math.min(c, y), w: Math.abs(x - a), h: Math.abs(y - c) };
      draw(); svg.insertAdjacentHTML('beforeend', elSvg(drag.z));
      return;
    }
    const el = b.e[sel];
    if (drag.mode === 'handle') {
      if (el.t === 'l') el.p[drag.h ? el.p.length - 1 : 0] = [x, y];
      else { el.w = Math.max(5, x - el.x); el.h = Math.max(5, y - el.y); }
    } else {
      const dx = x - drag.from[0], dy = y - drag.from[1];
      if (!drag.moved && Math.hypot(dx, dy) < 1) return;
      if (el.t === 'l') el.p = drag.orig.p.map(p => clamp(p[0] + dx, p[1] + dy));
      else [el.x, el.y] = clamp(drag.orig.x + dx, drag.orig.y + dy);
    }
    drag.moved = true;
    draw();
  };
  const end = ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (ev.type === 'pointercancel') { b = JSON.parse(d.snap); sel = -1; return emit(false); }
    if (d.mode === 'line') {
      const p = simplify(d.pts, 1.6), a = p[0], z = p[p.length - 1];
      if (p.length > 2 || (p.length === 2 && Math.hypot(z[0] - a[0], z[1] - a[1]) > 5)) { b.e.push({ t: 'l', k: tool, p }); push(d.snap); return emit(true); }
      return emit(false);
    }
    if (d.mode === 'zone') {
      if (d.z && d.z.w > 5 && d.z.h > 5) { b.e.push(d.z); sel = b.e.length - 1; push(d.snap); return emit(true); }
      return emit(false);
    }
    if (d.moved) { push(d.snap); return emit(true); }
    emit(false);
  };
  svg.onpointerup = svg.onpointercancel = end;

  const restore = (from, to) => { if (!from.length) return; to.push(JSON.stringify(b)); b = JSON.parse(from.pop()); sel = -1; emit(true); };
  const api = {
    setTool(t) { tool = t; sel = -1; emit(false); },
    undo: () => restore(undo, redo), redo: () => restore(redo, undo),
    remove: () => sel >= 0 && change(() => { b.e.splice(sel, 1); sel = -1; }),
    label: n => { const el = b.e[sel]; if (el?.t === 'p') change(() => { el.n = String(n).trim().slice(0, 2); }); },
    turn: () => { const el = b.e[sel]; if (el?.t === 'g') change(() => { el.r = ((el.r || 0) + 45) % 360; }); },
    rotate: () => change(() => { b = rotateBoard(b); sel = -1; }),
    background: bg => change(() => { b.bg = bg; }),
    clear: () => b.e.length && change(() => { b.e = []; sel = -1; }),
    get board() { return b; },
  };
  emit(false);
  return api;
}
