import { Stage } from './stage.js';
import { Pages, openPdf, makeCover, hits, noted, onRibbon, textBox, INKS, SIZES } from './pages.js';
import { Flat } from './flat.js';
import { exportAll, importAll } from './backup.js';
import * as db from './store.js';
const $ = id => document.getElementById(id), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const I = { sheet: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', book: 'M12 6C10 4 7 4 3 4v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14', box: 'M4 4h16v5H4zM5 9v11h14V9M12 11v6M9 14.5l3 3 3-3', back: 'M15 5l-7 7 7 7', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', plus: 'M12 5v14M5 12h14', flag: 'M7 4h10v16l-5-4-5 4z', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01', lamp: 'M8 3h8l3 9H5zM12 12v8M8 20h8', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3', redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h3', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', zoom: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5M8 11h6M11 8v6' };
document.querySelectorAll('[data-i]').forEach(b => { b.innerHTML = `<svg class="i" viewBox="0 0 24 24"><path d="${I[b.dataset.i]}"/></svg>`; b.setAttribute('aria-label', b.title); });
const ROOMS = { chiara: ['#d8d2c7', '#cfc8bc'], bordeaux: ['#5a231d', '#64271f'], ottanio: ['#17464a', '#1c5156'], oliva: ['#45431c', '#4c4a20'], noce: ['#5b3d26', '#6a4427'] };
const CLOTH = ['#7a2f2a', '#23595a', '#31507e', '#8a6a2c', '#4e3b63', '#40602f', '#9a4f2a', '#54606e'];
let S = { light: 'sera', paper: 'avorio', room: 'bordeaux', bright: 1, ghost: 'si', turn: 'animata', view: 'libro', win: 'no' }, three, flat, books = [], sel = 0, B = null, tool = null, stage, tab = 'indice', searchRun = 0;
let tt; const toast = (m, ms = 3600) => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); if (ms) tt = setTimeout(() => $('toast').hidden = true, ms); };
const lum = c => { const [r, g, b] = c.match(/\w\w/g).map(x => parseInt(x, 16)); return (r * .3 + g * .59 + b * .11) / 255; };
const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/* ---------- scaffale ---------- */
function shelf() {
  const W = innerWidth, H = innerHeight, bh = Math.min(H * .56, W * 1.02, 640), floor = Math.min(H * .84, H * .5 + bh * .6), st = $('shelf').style;
  st.setProperty('--floor', floor + 'px'); st.setProperty('--bh', bh + 'px');
  const wh = Math.min(H * .48, 430) * (W < 700 ? .52 : 1); st.setProperty('--wh', wh + 'px'); st.setProperty('--cx', W < 700 ? '88%' : '81%'); st.setProperty('--cy', floor + (W < 700 ? 74 : 38) - wh * .81 + 'px');
  sel = Math.max(0, Math.min(sel, books.length - 1)); const has = books.length > 0;
  $('empty').hidden = has; $('titles').hidden = !has; $('wick').style.opacity = has ? 1 : 0; $('name').hidden = document.body.dataset.mode === 'shelf'; $('info').disabled = !has;
  $('hint').textContent = has ? `${books.length} ${books.length === 1 ? 'libro' : 'libri'}. Trascina qui un PDF per aggiungerlo.` : '';
  const cont = $('books'), seen = new Set();
  const dims = books.map(b => { const h = bh * (b.aspect > 1 ? .74 : .9 + (hash(b.id) % 11) / 100), cw = Math.min(h * b.aspect, W * .7); return { h, cw, th: Math.max(30, Math.min(96, 24 + b.pages * .15)) * Math.min(1, bh / 480) }; });
  const A = 66 * Math.PI / 180, me = dims[sel], span = me ? me.th * Math.cos(A) + me.cw * Math.sin(A) : 0, x0 = W / 2 - span / 2;
  const place = (i, x, a, z) => {
    const b = books[i], d = dims[i]; seen.add(b.id); let e = cont.querySelector(`[data-id="${b.id}"]`);
    if (!e) {
      e = el('button', { className: 'bk' }, el('span', { className: 'sp' }, el('b'), el('i')), el('span', { className: 'cv' })); e.dataset.id = b.id;
      e.onclick = () => { if (moved) return; const j = books.findIndex(q => q.id === b.id); if (j === sel) openBook(books[j]); else { sel = j; shelf(); } }; cont.append(e);
    }
    e.setAttribute('aria-label', b.title + (i === sel ? ', apri' : '')); e.querySelector('b').textContent = b.title; e.querySelector('i').textContent = b.author || ''; e.querySelector('.cv').style.backgroundImage = `url("${b.cover}")`;
    const s = e.style; s.width = d.th + 'px'; s.height = d.h + 'px'; s.setProperty('--th', d.th + 'px'); s.setProperty('--cw', d.cw + 'px'); s.setProperty('--c', b.color); s.setProperty('--sc', lum(b.color) > .55 ? '#2a1a12' : '#f3dca6');
    s.transform = `translate3d(${x}px,0,${z}px) rotateY(${a}deg)`; s.visibility = x > -W && x < 2 * W ? '' : 'hidden';
  };
  if (me) {
    place(sel, x0, -66, 40); let x = x0 - 26; for (let i = sel - 1; i >= 0; i--) { x -= dims[i].th + 3; place(i, x, 0, 0); }
    x = x0 + span + 34; for (let i = sel + 1; i < books.length; i++) { place(i, x, 0, 0); x += dims[i].th + 3; }
    const t = books[sel].title, ts = Math.max(26, Math.min(H * .115, 92, W * .86 / (t.length * .47))); $('tc').textContent = t; $('titles').style.setProperty('--ts', ts + 'px');
    const w = $('tc').offsetWidth / 2 + W * .04, side = (n, b, k) => { n.textContent = b ? b.title : ''; n.style[k] = W / 2 + w + 'px'; }; side($('tp'), books[sel - 1], 'right'); side($('tn'), books[sel + 1], 'left');
  }
  cont.querySelectorAll('.bk').forEach(e => seen.has(e.dataset.id) || e.remove());
}
let moved = false, sx = null, wheelAt = 0;
const step = d => { const n = Math.max(0, Math.min(books.length - 1, sel + d)); if (n !== sel) { sel = n; shelf(); } };
$('row').addEventListener('pointerdown', e => { sx = e.clientX; moved = false; });
addEventListener('pointermove', e => { if (sx !== null && document.body.dataset.mode === 'shelf' && Math.abs(e.clientX - sx) > 60) { moved = true; step(e.clientX < sx ? 1 : -1); sx = e.clientX; } });
addEventListener('pointerup', () => { sx = null; });
$('shelf').addEventListener('wheel', e => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) > 8 && performance.now() - wheelAt > 130) { wheelAt = performance.now(); step(Math.sign(d)); } }, { passive: true });

async function addFiles(files, sample) {
  files = [...files].filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf'); if (!files.length) return toast('Posso aprire solo file PDF.');
  let last, bad = [];
  for (const [i, f] of files.entries()) {
    if (!sample) toast(files.length > 1 ? `Rilego ${i + 1} di ${files.length}: ${f.name}` : `Rilego ${f.name}…`, 0);
    let pdf;
    try {
      const buf = await f.arrayBuffer(); pdf = await openPdf(new Uint8Array(buf.slice(0))); const c = await makeCover(pdf), m = (await pdf.getMetadata().catch(() => ({}))).info || {};
      const clean = f.name.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').trim(), good = t => t && t.trim().length > 2 && !/untitled|senza titolo|microsoft word|\.(docx?|indd|tex|dvi|pdf|qxd)\b/i.test(t);
      const id = crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
      let col = c.color; if (col) { const k = Math.min(1, 150 / Math.max(...col)); col = hex(col.map(v => v * k)); } else col = CLOTH[hash(clean) % CLOTH.length];
      const b = { id, title: good(m.Title) ? m.Title.trim() : clean, author: (m.Author || '').trim(), pages: pdf.numPages, aspect: c.aspect, cover: c.cover, color: col, at: Date.now(), page: 1, marks: [] };
      await db.put('files', id, new Blob([buf], { type: 'application/pdf' })); await db.put('books', id, b); books.push(b); last = b;
    } catch (e) { console.error(e); bad.push([f.name, e]); } finally { pdf?.loadingTask.destroy(); }
  }
  if (last) { sel = books.indexOf(last); shelf(); }
  if (bad.length) toast(bad[0][1]?.name === 'QuotaExceededError' ? 'Spazio del browser esaurito: togli qualche libro e riprova.' : `Non riesco ad aprire ${bad.map(b => b[0]).join(', ')}. Il file potrebbe essere danneggiato o protetto.`, 7000); else if (!sample) $('toast').hidden = true;
  if (files.length === 1 && last && !sample) openBook(last);
}

/* ---------- lettore ---------- */
let opening = false;
async function openBook(b) {
  if (B || opening) return; opening = true; toast('Apro il libro…', 0);
  try {
    const blob = await db.get('files', b.id); if (!blob) throw Error('file mancante');
    b.marks = b.marks.map(m => typeof m === 'number' ? { p: m } : m); const pdf = await openPdf(new Uint8Array(await blob.arrayBuffer())), ann = await db.get('ann', b.id) || {}; for (const p in ann) ann[p] = ann[p].filter(o => o.t !== 'text' || o.txt.trim());
    const P = new Pages(pdf, Math.max(.4, Math.min(2.2, b.aspect)), ann, { paper: S.paper, ghost: S.ghost === 'si', plain: S.view === 'pdf', bookmark: p => b.marks.find(m => m.p === p), endpaper: b.color, onchange: r => stage.changed(r), ondrop: r => { three?.drop(r); flat?.drop(r); }, onfail: p => toast(`La pagina ${p} non si lascia disegnare.`) });
    B = { b, P, pdf, undo: [], redo: [], outline: null }; document.body.dataset.mode = 'read'; show(); setTool(null); mode(); $('toast').hidden = true; stage.cv.focus({ preventScroll: true });
    pdf.getOutline().then(async o => { const out = []; const walk = async (l, d) => { for (const it of l || []) { let p = 0; try { const dest = typeof it.dest === 'string' ? await pdf.getDestination(it.dest) : it.dest; if (dest) p = typeof dest[0] === 'object' ? await pdf.getPageIndex(dest[0]) + 1 : dest[0] + 1; } catch {} out.push([it.title, p, d]); if (d < 3) await walk(it.items, d + 1); } }; await walk(o, 0); if (B?.pdf === pdf) { B.outline = out; side(); } }).catch(() => { });
  } catch (e) { console.error(e); if (B) closeBook(); toast('Non riesco ad aprire questo libro.'); } finally { opening = false; }
}
function show() {
  const { b, P } = B, page = b.page; if (stage) { stage.finish(); stage.active = false; } document.body.dataset.view = S.view;
  if (S.view === 'pdf') { if (!flat) { flat = wire(new Flat($('flat'))); flat.onpage = () => B && arrived(flat.k); flat.onneed = () => B && load(flat.k); } stage = flat; }
  else try { three ??= wire(new Stage($('stage'))); stage = three; } catch (e) { console.error(e); S.view = 'pdf'; toast('Questo computer non riesce a mostrare il libro in 3D: uso la vista solo PDF.', 6000); return show(); }
  P.plain = !!stage.flat; b.page = page; stage.active = true; stage.setBook({ aspect: b.aspect, pages: P.n, color: b.color }); paint(); stage.side = page % 2 ? 1 : -1; const k = page >> 1; stage.view.x = stage.center(); stage.spread(k, p => P.rec(p), page); P.refresh(); load(k);
}
function setView(v) { S.view = v; look(); db.put('kv', 'look', S).catch(fail); }
function closeBook() { if (!B) return; stopRec(); closeMemo(); stage.finish(); save(true); searchRun++; const { P } = B; sweep(B.b, P.ann); B = null; stage.active = false; P.close(); document.body.dataset.mode = 'shelf'; $('q').value = ''; setTool(null); mode(); shelf(); }
let st; function save(now) { clearTimeout(st); if (!B) return; const { b, P } = B, go = () => { db.put('books', b.id, b).catch(fail); db.put('ann', b.id, P.ann).catch(fail); }; now ? go() : st = setTimeout(go, 500); }
const fail = e => { console.error(e); toast('Non riesco a salvare: spazio del browser esaurito?'); };
addEventListener('pagehide', () => save(true)); document.addEventListener('visibilitychange', () => document.hidden && save(true));
function load(k) { if (stage.flat) { const v = stage.list(), h = stage.pageHeightPx(); B.P.want(v, Math.min(matchMedia('(pointer:coarse)').matches ? 2400 : 3800, [1000, 1500, 2100, 2900, 3800].find(x => x >= h) || 3800)); for (const p of v) B.P.text(p).catch(() => { }); return; }
  const h = stage.pageHeightPx() * 1.15, res = Math.min(matchMedia('(pointer:coarse)').matches ? 2400 : 3800, [1000, 1500, 2100, 2900, 3800].find(v => v >= h) || 3800), v = [2 * k + 1, 2 * k]; B.P.want(v, res); const near = [2 * k + 2, 2 * k + 3, 2 * k - 1, 2 * k - 2].filter(p => p > 0 && p <= B.P.n); B.P.queue.push(...near.map(p => [p, Math.min(res, 1500)])); for (const p of v) if (p > 0 && p <= B.P.n) B.P.text(p).catch(() => { }); }
const maxK = () => Math.floor(B.P.n / 2);
const cur = () => stage.turn ? (stage.turn.goal ? stage.turn.to : stage.turn.from) : stage.k;
function arrived(k) { if (!B) return; B.b.page = Math.max(1, Math.min(B.P.n, stage.single ? 2 * k + (stage.side > 0 ? 1 : 0) : 2 * k || 1)); load(k); mode(); save(); }
function goK(k, side) { k = Math.max(0, Math.min(maxK(), k)); if (stage.single && side) stage.side = side; if (k === cur()) { stage.finish(); arrived(k); stage.dirty = true; return; } closeMemo(); stage.finish(); load(k); stage.flip(k, false, arrived); mode(); }
const here = m => stage.single ? m.p === B.b.page : m.p >> 1 === cur();
const goPage = (p, y) => { p = Math.max(1, Math.min(B.P.n, p)); if (stage.flat) { closeMemo(); stage.scrollTo(p, y ?? B.P.marks?.get(p)?.[0]?.[1]); return; } goK(Math.floor(p / 2), p % 2 ? 1 : -1); };
function next(d) {
  if (stage.single) { const k = cur(), p = 2 * k + (stage.side > 0 ? 1 : 0) + d; if (p < 1 || p > B.P.n) return; stage.zoom > 1 && stage.pan.set(0, stage.pan.y); goPage(p); } else goK(cur() + d);
}
// Cosa c'è da aprire in quel punto: prima nastro e bollini, poi i segni, preferendo quelli con una nota.
function noteAt(p, h, only) {
  if (!p || p < 1 || p > B.P.n) return null; const l = B.P.ann[p] || [], bm = B.P.bookmark(p); if (bm && onRibbon(h.x, h.y, B.P.aspect, h.right)) return bm;
  let best = null, d = .028; for (const o of l) if (noted(o)) { const [x, y] = B.P.badgeAt(o, p), q = Math.hypot(h.x - x, h.y - y); if (q < d) { d = q; best = o; } } if (best || only) return best;
  const hit = l.filter(o => hits(o, h.x, h.y, .006)), top = hit.at(-1); return top?.t === 'text' ? top : hit.findLast(noted) || top || null;
}
const openNote = (o, p, x, y, h) => o.t === 'text' ? openText(o, p, x, y, h) : memo(o, p, x, y + 20);
// Punto dello schermo in cui si vede (x, y) della pagina p, cercato per approssimazioni.
function locate(p, x, y) {
  const s = stage, r = s.cv.getBoundingClientRect(); let best = null, cx = r.left + r.width / 2, cy = r.top + r.height / 2, w = r.width / 2, h = r.height / 2;
  for (let n = 0; n < 5; n++) { const N = n ? 3 : 10, ox = cx, oy = cy; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const X = ox + w * i / N, Y = oy + h * j / N, q = s.pick(X, Y); if (!q || (q.p ?? 2 * s.k + (q.right ? 1 : 0)) !== p) continue; const e = Math.hypot(q.x - x, q.y - y); if (!best || e < best.e) { best = { e, X, Y }; cx = X; cy = Y; } } if (!best) return null; w /= N * .8; h /= N * .8; }
  return best;
}
let revealing = 0;
// Dall'elenco: va alla pagina, aspetta che sia ferma e apre la nota accanto al suo segno.
async function reveal(o, p, y) {
  const run = ++revealing, book = B; goPage(p, y); let was = null; const r = o.r?.at(-1), a = o.t === 'text' ? [o.x + o.w / 2, o.y + .01] : r ? [r[0] + r[2] / 2, r[1] + r[3]] : Array.isArray(o.p) ? o.p[o.p.length >> 1] : [B.P.aspect / 2, .06];
  for (let i = 0; i < 40; i++) {
    await new Promise(f => setTimeout(f, 90)); if (run !== revealing || B !== book) return; if (stage.turn) continue;
    const q = locate(p, ...a); if (q && was && Math.hypot(q.X - was.X, q.Y - was.Y) < 3) return openNote(o, p, q.X, q.Y, { x: a[0], y: a[1] }); was = q;
  }
}
function wire(s) {
  const cv = s.cv, ptr = new Map(); let g = null, lastTap = 0, whAt = 0, zt;
  const zoomed = () => { clearTimeout(zt); zt = setTimeout(() => { if (B) { load(cur()); mode(); } }, 220); mode(); };
  s.zoomed = zoomed;
  const page = h => h.p ?? 2 * s.k + (h.right ? 1 : 0);
  cv.addEventListener('pointerdown', e => {
    if (!B || e.button) return; if (s.flat) { const r = cv.getBoundingClientRect(); if (e.clientX - r.left > cv.clientWidth || e.clientY - r.top > cv.clientHeight) return; } closePops(); const writing = M?.o.t === 'text'; closeMemo(); try { cv.setPointerCapture(e.pointerId); } catch { } ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { cancelInk(); if (g?.t === 'turn') s.release(false); const [a, b] = [...ptr.values()]; g = { t: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: s.zoom, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
    if (ptr.size > 2) return;
    const h = s.turn ? null : s.pick(e.clientX, e.clientY); revealing++;
    if (tool === 'text' && h) {
      const p = page(h); if (p < 1 || p > B.P.n) return; const o = (B.P.ann[p] || []).findLast(a => a.t === 'text' && hits(a, h.x, h.y, .008));
      const note = o ? null : noteAt(p, h, true); if (note) { g = { t: 'note', o: note, p, h }; return; }
      if (!o && writing) { g = null; return; } // il primo tocco fuori chiude soltanto
      g = { t: 'text', p, o, h, last: h, was: o && { ...o }, grow: o && h.x > o.x + o.w - .02 }; return;
    }
    if (tool && h) { const p = page(h); if (p < 1 || p > B.P.n) return; g = tool === 'eraser' ? { t: 'erase', p, del: [] } : { t: 'ink', p, right: h.right, x: e.clientX, y: e.clientY, tap: noteAt(p, h, !TEXT.includes(tool)), h }; if (g.t === 'ink') { g.a = TEXT.includes(tool) ? B.P.caret(p, h.x, h.y, .02) : null; B.P.rec(p).live = g.a === null ? { t: tool, p: [[h.x, h.y]] } : { t: tool, ...B.P.range(p, g.a, g.a) }; B.P.compose(B.P.rec(p)); } else erase(h); return; }
    g = { t: 'maybe', x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, h, at: e.timeStamp };
  });
  const erase = h => { const l = B.P.ann[g.p] || [], hit = l.filter(q => hits(q, h.x, h.y, q.r ? .002 : .011)); if (hit.length) { g.del.push(...hit); B.P.ann[g.p] = l.filter(q => !hit.includes(q)); B.P.compose(B.P.rec(g.p)); } };
  const cancelInk = () => { if (g?.t === 'text') { if (g.o) Object.assign(g.o, g.was); const r = B.P.rec(g.p); r.live = null; B.P.compose(r); } else if (g?.t === 'ink') { const r = B.P.rec(g.p); r.live = null; B.P.compose(r); } else if (g?.t === 'erase') endErase(); };
  const endErase = () => { if (g.del.length) commit({ p: g.p, add: [], del: g.del }, true); };
  cv.addEventListener('pointermove', e => {
    if (B && !ptr.size && !e.buttons && e.pointerType === 'mouse') { const h = s.turn ? null : s.pick(e.clientX, e.clientY); cv.style.cursor = h && tool !== 'eraser' && noteAt(page(h), h, !!tool && !TEXT.includes(tool)) ? 'pointer' : ''; }
    if (!ptr.has(e.pointerId) || !g || !B) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (g.t === 'pinch') { if (ptr.size < 2) return; const [a, b] = [...ptr.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; s.zoomTo(g.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d, ...m); if (s.zoom > 1) s.panBy(m[0] - g.m[0], m[1] - g.m[1]); g.m = m; zoomed(); return; }
    if (g.t === 'ink') {
      const r = B.P.rec(g.p), l = r.live; if (!l) return; if (l.r) { const h = s.pick(e.clientX, e.clientY); if (h && page(h) === g.p) { const c = B.P.caret(g.p, h.x, h.y, 9); if (c !== null && c !== g.c) { g.c = c; Object.assign(l, B.P.range(g.p, g.a, c)); B.P.compose(r); } } return; } const mk = TEXT.includes(tool);
      for (const c of (e.getCoalescedEvents?.() || []).concat(e)) { const h = s.pick(c.clientX, c.clientY); if (!h || page(h) !== g.p) continue; const q = l.p.at(-1); if (Math.hypot(h.x - q[0], h.y - q[1]) > .0012) l.p.push([+h.x.toFixed(4), +h.y.toFixed(4)]); }
      if (mk) { const a = l.p[0], b = l.p.at(-1); if (Math.abs(b[1] - a[1]) < Math.max(.018, Math.abs(b[0] - a[0]) * .12)) { l.view = [a, [b[0], a[1]]]; } else l.view = null; }
      if (l.view) { const raw = l.p; l.p = l.view; B.P.compose(r); l.p = raw; } else B.P.compose(r); return;
    }
    if (g.t === 'erase') { const h = s.pick(e.clientX, e.clientY); if (h && page(h) === g.p) erase(h); return; }
    if (g.t === 'text') {
      const h = s.pick(e.clientX, e.clientY), A = B.P.aspect; if (!h || page(h) !== g.p) return; const dx = h.x - g.h.x, dy = h.y - g.h.y; if (!g.moved && Math.hypot(dx, dy) < .01) return; g.moved = true; g.last = h; const r = B.P.rec(g.p), fit = (v, a, b) => +Math.max(a, Math.min(b, v)).toFixed(4);
      if (!g.o) r.live = { t: 'text', x: Math.min(h.x, g.h.x), y: Math.min(h.y, g.h.y), w: Math.max(.08, Math.abs(dx)), s: SIZES[pen.size], txt: '' };
      else if (g.grow) g.o.w = fit(g.was.w + dx, .08, A - g.o.x); else { g.o.x = fit(g.was.x + dx, 0, A - g.o.w); g.o.y = fit(g.was.y + dy, 0, .97); }
      B.P.compose(r); return;
    }
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (g.t === 'maybe' && Math.hypot(dx, dy) > 7) {
      if (s.flat || s.zoom > 1.02) g.t = 'pan';
      else if (Math.abs(dx) > Math.abs(dy)) {
        const dir = dx < 0 ? 1 : -1;
        if (s.single) g.t = 'swipe'; else { const k = cur() + dir; if (k < 0 || k > maxK()) { g = null; return; } s.finish(); load(k); s.flip(k, true, arrived); g.t = 'turn'; g.dir = dir; }
      } else g.t = 'none';
    }
    if (g.t === 'pan') s.panBy(e.clientX - g.lx, e.clientY - g.ly);
    if (g.t === 'turn') s.drag(-g.dir * dx / (Math.min(innerWidth, innerHeight * 2 * s.spec.w) * .8));
    g.lx = e.clientX; g.ly = e.clientY;
  });
  const up = e => {
    if (!ptr.delete(e.pointerId) || !g || !B) return; const q = g; if (q.t === 'pinch') { if (!ptr.size) g = null; return; }
    if (q.t === 'note') { g = null; if (e.type === 'pointerup') openNote(q.o, q.p, e.clientX, e.clientY, q.h); return; }
    if (q.t === 'ink' && q.tap && e.type === 'pointerup' && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 7) { const r = B.P.rec(q.p); r.live = null; B.P.compose(r); g = null; openNote(q.tap, q.p, e.clientX, e.clientY, q.h); return; }
    if (q.t === 'ink') { const r = B.P.rec(q.p), l = r.live; r.live = null; if (l && e.type !== 'pointercancel') { const o = l.r ? { t: l.t, r: l.r, q: l.q } : { t: l.t, p: l.view || l.p }; commit({ p: q.p, add: [o], del: [] }); if (TEXT.includes(l.t)) memo(o, q.p, e.clientX, e.clientY + 22); } else B.P.compose(r); }
    else if (q.t === 'erase') endErase();
    else if (q.t === 'text') {
      g = q; if (e.type === 'pointercancel') { cancelInk(); g = null; return; } const r = B.P.rec(q.p), live = r.live; r.live = null; g = null;
      if (q.o && q.moved) { q.o.at = Date.now(); commit({ p: q.p, add: [q.o], del: [q.was] }, true); return; }
      let o = q.o; const fresh = !o;
      if (fresh) { const A = B.P.aspect, w = live && live.w > .09 ? live.w : Math.min(.36, A * .6), x = Math.max(0, Math.min(A - w - .01, live ? live.x : q.h.x)); o = { t: 'text', id: Date.now(), at: Date.now(), x: +x.toFixed(4), y: +Math.min(.95, live ? live.y : Math.max(0, q.h.y - .012)).toFixed(4), w: +Math.min(w, A).toFixed(4), s: SIZES[pen.size], c: pen.c, bg: pen.bg, txt: '' }; (B.P.ann[q.p] ??= []).push(o); B.P.compose(r); }
      openText(o, q.p, e.clientX, e.clientY, q.last, fresh); return;
    }
    else if (q.t === 'turn') { const v = Math.abs(e.clientX - q.x) / Math.max(1, e.timeStamp - q.at); s.release(e.type === 'pointerup' && ((s.turn?.p || 0) > .3 || (v > .5 && s.turn?.p > .04))); }
    else if (q.t === 'swipe') { if (Math.abs(e.clientX - q.x) > 40) next(e.clientX < q.x ? 1 : -1); }
    else if (q.t === 'maybe' && e.type === 'pointerup') {
      const hp = q.h && page(q.h), o = hp && noteAt(hp, q.h);
      if (o) openNote(o, hp, e.clientX, e.clientY, q.h);
      else if (e.timeStamp - lastTap < 320) { lastTap = 0; toggleZoom(e.clientX, e.clientY); }
      else { lastTap = e.timeStamp; if (s.zoom === 1 && !tool && !s.flat) { const f = q.h ? q.h.x / s.spec.w : -1, edge = q.h && (q.h.right ? f > .8 ? 1 : 0 : f < .2 ? -1 : 0); if (edge) { lastTap = 0; next(edge); } } }
    }
    g = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => {
    if (s.flat && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (!B) return; const m = e.deltaMode ? 30 : 1;
    if (e.ctrlKey || e.metaKey) { s.zoomTo(s.zoom * Math.exp(-e.deltaY * m * .004), e.clientX, e.clientY); zoomed(); }
    else if (s.zoom > 1.02) s.panBy(-e.deltaX * m, -e.deltaY * m);
    else { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) * m > 12 && performance.now() - whAt > 420) { whAt = performance.now(); next(Math.sign(d)); } }
  }, { passive: false });
  return s;
}
function toggleZoom(x, y) { if (Math.abs(stage.zoom - 1) > .02) stage.zoomTo(1); else { if (x === undefined) { x = innerWidth * (stage.single ? .5 : .28); y = innerHeight * .2; } stage.zoomTo(stage.single ? 2 : 1.9, x, y); } stage.zoomed(); }
function commit(op, done) { const a = B.P.ann, l = a[op.p] || []; if (!done) a[op.p] = l.filter(s => !op.del.includes(s)).concat(op.add); B.undo.push(op); B.redo = []; B.P.compose(B.P.rec(op.p)); mode(); save(); }
function history(from, to, back) { const op = B?.[from].pop(); if (!op) return; const [add, del] = back ? [op.del, op.add] : [op.add, op.del], a = B.P.ann; a[op.p] = (a[op.p] || []).filter(s => !del.includes(s)).concat(add); B[to].push(op); B.P.compose(B.P.rec(op.p)); const k = Math.floor(op.p / 2); if (k !== cur()) goPage(op.p); mode(); save(); }

/* ---------- comandi ---------- */
const TI = {
  pen: ['Stilografica (1)', '<path d="M14 0l7 20-3 8h-8l-3-8z" fill="#e8bd63"/><path d="M14 0l7 20-3 8h-4z" fill="#a87726"/><path d="M14 3v14" stroke="#4a3210"/><circle cx="14" cy="18" r="1.6" fill="#4a3210"/><path d="M8 28h12l2 60H6z" fill="#1d2a5c"/><path d="M10 28h3l-1 60H8z" fill="#5668ae"/>'],
  pencil: ['Matita (2)', '<path d="M14 0l8 24H6z" fill="#e9c793"/><path d="M14 0l3 9h-6z" fill="#3c3937"/><path d="M6 24q4-4 5 0 3-4 6 0 1-4 5 0v64H6z" fill="#c8482f"/><path d="M11 24h6v64h-6z" fill="#e8694c"/>'],
  yellow: ['Evidenziatore giallo (3)', '<path d="M9 6l10-6v18H9z" fill="#ffe940"/><path d="M7 18h14l2 12H5z" fill="#33302e"/><path d="M5 30h18v58H5z" fill="#f2d21f"/><path d="M8 30h4v58H8z" fill="#fff08a"/>'],
  pink: ['Evidenziatore rosa (4)', '<path d="M9 6l10-6v18H9z" fill="#ff7db8"/><path d="M7 18h14l2 12H5z" fill="#33302e"/><path d="M5 30h18v58H5z" fill="#ee5a9e"/><path d="M8 30h4v58H8z" fill="#ffb0d5"/>'],
  under: ['Sottolinea (5)', '<path d="M11 0h6l3 14H8z" fill="#d8d4cc"/><path d="M14 0h3l3 14h-6z" fill="#a9a49b"/><path d="M6 14h16v74H6z" fill="#c0281c"/><path d="M9 14h4v74H9z" fill="#e8695c"/><path d="M4 26h20" stroke="#f4e4d2" stroke-width="3"/>'],
  eraser: ['Gomma (6)', '<path d="M3 12l20-6 3 5v77H3z" fill="#f3f0ea"/><path d="M3 12l20-6 3 5-21 6z" fill="#fff"/><path d="M3 36h23v52H3z" fill="#3b6ea5"/>'],
  text: ['Casella di testo (T)', '<path d="M1 8h26v80H1z" fill="#fff3b8"/><path d="M1 8h26v5H1z" fill="#ecd98a"/><path d="M7 19h14M14 19v17M11 36h6M7 19v3M21 19v3" fill="none" stroke="#1d2a5c" stroke-width="2.6" stroke-linecap="round"/>']
};
for (const t in TI) { const b = el('button', { title: TI[t][0], onclick: () => setTool(tool === t ? null : t) }); b.dataset.t = t; b.setAttribute('aria-label', TI[t][0]); b.innerHTML = `<svg viewBox="0 0 28 88">${TI[t][1]}</svg>`; $('tools').append(b); }
const TEXT = ['yellow', 'pink', 'under'];
let pen = { size: 'medio', c: 'blu', bg: false }; // aspetto delle prossime caselle
function setTool(t) { tool = t; if (B && !!B.P.frames !== (t === 'text')) { B.P.frames = t === 'text'; B.P.refresh(); } $('tools').childNodes.forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); $('reader').classList.toggle('draw', !!t); }
function mode() {
  const r = !!B; document.querySelectorAll('.r').forEach(e => e.hidden = !r); document.querySelectorAll('.s').forEach(e => e.hidden = r); $('tray').hidden = !r; $('name').hidden = !r; $('toc').title = r ? 'Indice e segnalibri' : 'Tutti i libri';
  if (!r) return; const k = cur(), n = B.P.n, a = 2 * k, b = 2 * k + 1; $('name').textContent = B.b.title;
  $('pg').textContent = stage.single ? `${stage.side > 0 ? Math.min(b, n) : Math.max(a, 1)} / ${n}` : a < 1 ? `1 di ${n}` : b > n ? `${a}` : `${a}–${b}`;
  $('undo').disabled = !B.undo.length; $('redo').disabled = !B.redo.length; $('zoom').setAttribute('aria-pressed', stage.zoom > 1.02); $('mark').setAttribute('aria-pressed', B.b.marks.some(here)); const v = $('view'); setIco(v, stage.flat ? 'book' : 'sheet'); v.title = stage.flat ? 'Vista libro (V)' : 'Solo PDF (V)'; v.setAttribute('aria-label', v.title); side();
}
const paint = () => { three?.setLook({ light: S.light, table: ROOMS[S.room][1], bright: +S.bright, win: S.win === 'si' }); if (three) { three.fast = S.turn === 'rapida'; three.still = S.turn === 'nessuna' || matchMedia('(prefers-reduced-motion:reduce)').matches; } };
function look() {
  document.body.dataset.view = S.view; if (B && !!stage.flat !== (S.view === 'pdf')) { stopRec(); closeMemo(); show(); mode(); stage.cv.focus({ preventScroll: true }); }
  document.documentElement.style.setProperty('--room', ROOMS[S.room][0]); document.body.classList.toggle('lt', S.room === 'chiara'); paint(); if (B && (B.P.paper !== S.paper || B.P.ghost !== (S.ghost === 'si'))) { B.P.paper = S.paper; B.P.ghost = S.ghost === 'si'; B.P.refresh(); }
  const seg = (id, o, key) => $(id).replaceChildren(...Object.entries(o).map(([k, v]) => { const b = el('button', { textContent: typeof v === 'string' ? v : '', title: k, onclick: () => { S[key] = k; look(); db.put('kv', 'look', S).catch(fail); } }); if (typeof v !== 'string') { b.style.background = v[0]; b.setAttribute('aria-label', k); } b.setAttribute('aria-pressed', S[key] === k); return b; }));
  seg('l-view', { libro: 'Libro', pdf: 'Solo PDF' }, 'view'); seg('l-win', { si: 'Sì', no: 'No' }, 'win'); seg('l-light', { giorno: 'Giorno', sera: 'Sera', candela: 'Candela' }, 'light'); seg('l-paper', { bianca: 'Bianca', avorio: 'Avorio', antica: 'Antica' }, 'paper'); seg('l-ghost', { si: 'Sì', no: 'No' }, 'ghost'); seg('l-turn', { animata: 'Animata', rapida: 'Rapida', nessuna: 'Nessuna' }, 'turn'); seg('l-room', ROOMS, 'room'); $('bright').value = S.bright;
}
$('bright').oninput = e => { S.bright = +e.target.value; paint(); }; $('bright').onchange = () => db.put('kv', 'look', S).catch(fail);
const closePops = () => { $('lightpop').hidden = true; if (innerWidth < 900) $('side').hidden = true; };
function row(label, p, d = 0, y) { const b = el('button', { onclick: () => { goPage(p, y); if (innerWidth < 900) $('side').hidden = true; } }, el('span', { textContent: label }), el('em', { textContent: p || '' })); b.style.paddingLeft = 10 + d * 16 + 'px'; b.disabled = !p; return b; }
function side() {
  if ($('side').hidden) return; const L = $('list'), msg = t => el('p', { textContent: t });
  if (!B) { $('q').hidden = $('tabs').hidden = true; L.replaceChildren(...books.map((b, i) => { const e = el('button', { className: i === sel ? 'on' : '', onclick: () => { sel = i; $('side').hidden = true; shelf(); } }, el('span', { textContent: b.title }), el('em', { textContent: b.pages + ' pag.' })); return e; })); return; }
  $('q').hidden = false; if ($('q').value.trim().length > 1) { $('tabs').hidden = true; return; } $('tabs').hidden = false;
  $('tabs').replaceChildren(...Object.entries({ indice: 'Indice', segni: 'Segnalibri', note: 'Note' }).map(([k, v]) => { const b = el('button', { textContent: v, onclick: () => { tab = k; side(); } }); b.setAttribute('aria-pressed', tab === k); return b; }));
  const top = L.scrollTop, k = cur();
  if (tab === 'indice') { const o = B.outline; L.replaceChildren(...(o?.length ? o.map(x => row(x[0], x[1], x[2])) : [msg(o ? 'Questo PDF non ha un indice.' : 'Leggo l’indice…')])); if (o) { let on; o.forEach((x, i) => { if (x[1] && x[1] <= 2 * k + 1) on = i; }); L.children[on]?.classList.add('on'); } }
  if (tab === 'segni') L.replaceChildren(...(B.b.marks.length ? B.b.marks.map(m => item(m, m.p, m.note || 'Pagina ' + m.p, true)) : [msg('Premi B per mettere un segnalibro alla pagina aperta.')]));
  if (tab === 'note') { const ps = Object.keys(B.P.ann).filter(p => B.P.ann[p].length).map(Number).sort((a, b) => a - b); L.replaceChildren(...(ps.length ? ps.flatMap(p => { const a = B.P.ann[p], t = a.filter(o => o.r || o.txt || noted(o)), n = a.length - t.length; return [...t.map(o => item(o, p, o.txt || o.q || 'Disegno')), ...(n ? [row(n === 1 ? '1 segno a mano' : n + ' segni a mano', p)] : [])]; }) : [msg('Evidenzia una frase o scrivi in una casella di testo: le ritrovi qui, con le loro note.')])); }
  L.scrollTop = top;
}
let qt; $('q').oninput = () => { clearTimeout(qt); const run = ++searchRun; qt = setTimeout(async () => {
  if (!B || run !== searchRun) return; const q = $('q').value, L = $('list'); if (q.trim().length < 2) { B.P.clearSearch(); side(); return; } side(); const head = el('p', { textContent: 'Cerco…' }); L.replaceChildren(head);
  const n = await B.P.search(q, (p, c, a, m, z) => { const b = row('', p); b.firstChild.append(a, el('mark', { textContent: m }), z); L.append(b); }, () => run === searchRun && !!B); if (run === searchRun) head.textContent = n ? `${n} ${n === 1 ? 'risultato' : 'risultati'}` : 'Nessun risultato. Se il PDF è una scansione, non contiene testo da cercare.';
}, 220); };
$('q').onkeydown = e => { if (e.key === 'Enter') $('list').querySelector('button')?.click(); };
const openSide = f => { const s = $('side'); if (!f && !s.hidden) { s.hidden = true; return; } s.hidden = false; $('lightpop').hidden = true; side(); if (f) { $('q').focus(); $('q').select(); } };
function dialog(...k) { const d = $('dlg'); d.replaceChildren(...k); d.showModal(); }
$('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };
const btn = (t, f, q) => el('button', { className: 'btn' + (q ? ' q' : ''), textContent: t, onclick: f });
function details() {
  const b = B?.b || books[sel]; if (!b) return; const t = el('input', { type: 'text', value: b.title }), a = el('input', { type: 'text', value: b.author }), D = $('dlg');
  const keys = el('dl'); for (const [k, v] of [['← →', 'volta pagina (o trascinala)'], ['Doppio clic, Z', 'avvicina la pagina'], ['Ctrl + rotella', 'ingrandimento libero'], ['1 – 6', 'penna, matita, due evidenziatori, sottolinea, gomma'], ['T', 'casella di testo: tocca la pagina e scrivi'], ['B', 'segnalibro'], ['R', 'registra una nota vocale, R per finire'], ['V', 'passa da libro a solo PDF'], ['F', 'schermo intero']]) keys.append(el('dt', { textContent: k }), el('dd', { textContent: v }));
  dialog(el('h2', { textContent: 'Il libro' }), el('label', {}, 'Titolo', t), el('label', {}, 'Autore', a), keys, el('div', { className: 'acts' },
    btn('Salva', () => { b.title = t.value.trim() || b.title; b.author = a.value.trim(); db.put('books', b.id, b).catch(fail); D.close(); mode(); shelf(); }), btn('Scarica il PDF', async () => { const u = URL.createObjectURL(await db.get('files', b.id)); el('a', { href: u, download: b.title.replace(/[\\/:*?"<>|]/g, ' ') + '.pdf' }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }, 1),
    btn('Togli dallo scaffale', () => dialog(el('h2', { textContent: `Togliere «${b.title}»?` }), el('p', { textContent: 'Si cancellano da questo browser la copia del PDF, le tue annotazioni e le note vocali. Il file originale resta dov’è.' }), el('div', { className: 'acts' }, btn('Togli', async () => { D.close(); if (B) closeBook(); for (const s of ['books', 'files', 'ann']) await db.del(s, b.id); for (const k of await db.keys('files')) if (k.startsWith(`voce:${b.id}:`)) await db.del('files', k); books = books.filter(x => x.id !== b.id); shelf(); }), btn('Annulla', () => D.close(), 1))), 1)));
}
function askPage() { const i = el('input', { type: 'text', inputMode: 'numeric', value: B.b.page }), go = () => { const p = parseInt(i.value); $('dlg').close(); if (p) goPage(p); }; i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; dialog(el('h2', { textContent: 'Vai a pagina' }), el('label', {}, `Da 1 a ${B.P.n}`, i), el('div', { className: 'acts' }, btn('Vai', go))); i.select(); }
function flag() {
  const k = cur(); let m = B.b.marks.find(here); stage.finish();
  if (!m) { m = { p: stage.single ? B.b.page : Math.min(B.P.n, 2 * k + 1) }; B.b.marks.push(m); B.b.marks.sort((a, b) => a.p - b.p); redraw(m.p); mode(); save(); }
  const r = $('mark').getBoundingClientRect(); memo(m, m.p, r.left, r.bottom + 12);
}
const redraw = p => { const r = B?.P.recs.get(p); if (r) B.P.compose(r); };

/* ---------- note scritte e vocali ---------- */
let M = null, R = null, playing = null; // nota aperta, registrazione in corso, audio in ascolto
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const ico = (i, t, f, c = '') => { const b = el('button', { className: 'ib ' + c, title: t, onclick: f }); b.setAttribute('aria-label', t); b.innerHTML = `<svg class="i" viewBox="0 0 24 24"><path d="${I[i]}"/></svg>`; return b; };
const setIco = (b, i) => b.querySelector('path').setAttribute('d', I[i]);
function hush() { if (playing) { playing.a.pause(); URL.revokeObjectURL(playing.a.src); playing.off(); playing = null; } }
function voice(v, ondel) {
  const fill = el('i'), bar = el('div', { className: 'bar' }, fill), t = el('time', { textContent: mmss(v.d) });
  const b = ico('play', 'Ascolta la nota vocale', async () => {
    if (playing?.b === b) { const { a } = playing; if (a.paused) { a.play(); setIco(b, 'pause'); } else { a.pause(); setIco(b, 'play'); } return; }
    hush(); const f = await db.get('files', v.id); if (!f) return toast('Questa nota vocale non c’è più.'); const a = new Audio(URL.createObjectURL(f));
    playing = { a, b, off: () => { setIco(b, 'play'); fill.style.width = 0; t.textContent = mmss(v.d); } }; a.ontimeupdate = () => { fill.style.width = Math.min(100, a.currentTime / v.d * 100) + '%'; t.textContent = mmss(a.currentTime); }; a.onended = hush; setIco(b, 'pause'); a.play().catch(e => { console.error(e); hush(); toast('Non riesco a riprodurre la nota.'); });
  });
  bar.onclick = e => { if (playing?.b === b) { const r = bar.getBoundingClientRect(); playing.a.currentTime = (e.clientX - r.left) / r.width * v.d; } };
  return el('div', { className: 'vo' }, b, bar, t, ...(ondel ? [ico('bin', 'Elimina la nota vocale', ondel, 'x')] : [el('span', { textContent: ' ' })]));
}
function item(o, p, label) { const go = () => { if (innerWidth < 900) $('side').hidden = true; reveal(o, p, o.r ? o.r[0][1] : o.y ?? (Array.isArray(o.p) ? o.p[0][1] : undefined)); }, b = row(label, p); b.onclick = go; const d = el('div', { className: 'it' }, b); if (o.note && o.note !== label) d.append(el('p', { textContent: o.note, onclick: go })); for (const v of o.v || []) d.append(voice(v)); return d; }
function memo(o, p, x, y, more) { stopRec(); closeMemo(); M = { o, p, x, y, ...more }; paintMemo(); }
// La scheda sta sotto la casella, o sopra se in basso non c'è posto: ciò che scrivi resta visibile.
function openText(o, p, x, y, h, fresh) { const u = stage.pageHeightPx() / Math.min(devicePixelRatio || 1, 2); memo(o, p, x, y + (o.y + textBox(o).h - h.y) * u + 34, { up: y - (h.y - o.y) * u - 14, fresh, was: { ...o } }); $('memo').querySelector('textarea').focus({ preventScroll: true }); }
function textFields() {
  const { o, p } = M, pick = f => { f(); o.at = Date.now(); redraw(p); save(); paintMemo(); $('memo').querySelector('textarea').focus({ preventScroll: true }); }, ta = el('textarea', { className: 'tx', value: o.txt, placeholder: 'Scrivi sulla pagina' }); ta.setAttribute('aria-label', ta.placeholder);
  ta.oninput = () => { o.txt = ta.value; o.at = Date.now(); redraw(p); save(); }; const on = (b, v) => { b.setAttribute('aria-pressed', v); return b; };
  return [ta, el('div', { className: 'seg' }, ...Object.entries(SIZES).map(([k, v]) => on(el('button', { textContent: k[0].toUpperCase() + k.slice(1), onclick: () => pick(() => { o.s = v; pen.size = k; }) }), o.s === v))),
    el('div', { className: 'opt' }, el('div', { className: 'ink' }, ...Object.entries(INKS).map(([k, v]) => { const b = on(el('button', { title: k, onclick: () => pick(() => { o.c = pen.c = k; }) }), o.c === k); b.style.background = v; b.setAttribute('aria-label', 'Inchiostro ' + k); return b; })), el('div', { className: 'seg' }, ...[['Testo', false], ['Foglietto', true]].map(([n, v]) => on(el('button', { textContent: n, onclick: () => pick(() => { o.bg = pen.bg = v; }) }), !!o.bg === v))))];
}
function endText({ o, p, was, fresh }) {
  const l = B.P.ann[p] || []; if (!l.includes(o)) return;
  if (!o.txt.trim()) { B.P.ann[p] = l.filter(q => q !== o); if (!fresh) commit({ p, add: [], del: [was] }, true); redraw(p); save(); }
  else if (fresh) commit({ p, add: [o], del: [] }, true); else if (['txt', 's', 'c', 'bg'].some(k => o[k] !== was[k])) commit({ p, add: [o], del: [was] }, true);
}
function paintMemo() {
  const { o, p, x, y, up } = M, m = $('memo'), tx = o.t === 'text', bm = B.b.marks.includes(o); m.hidden = false; hush();
  const ta = el('textarea', { value: o.note || '', placeholder: bm ? 'Nome del segnalibro o nota' : 'Scrivi una nota' }); ta.setAttribute('aria-label', ta.placeholder);
  ta.oninput = () => { o.note = ta.value; redraw(p); save(); };
  const rec = el('button', { className: 'rec' + (R ? ' on' : ''), title: 'R', onclick: () => R ? stopRec() : record() }, ...(R ? [el('span', { textContent: 'Ferma' }), el('s'), el('time', { textContent: '0:00' })] : [el('span', { textContent: 'Registra nota vocale' })]));
  m.replaceChildren(...(tx ? textFields() : o.q ? [el('blockquote', { textContent: '«' + o.q + '»' })] : bm ? [el('blockquote', { textContent: 'Segnalibro, pagina ' + p })] : []), ...(o.v || []).map(v => voice(v, () => { o.v = o.v.filter(q => q !== v); redraw(p); save(); paintMemo(); side(); })), rec, ...(tx ? [] : [ta]),
    el('div', { className: 'acts' }, el('button', { textContent: bm ? 'Togli segnalibro' : tx ? 'Cancella casella' : 'Cancella segno', onclick: () => { stopRec(true); if (tx && M.fresh) { o.txt = ''; closeMemo(); return; } if (bm) { B.b.marks = B.b.marks.filter(q => q !== o); redraw(p); mode(); save(); } else commit({ p, add: [], del: [o] }); closeMemo(); } }), el('button', { textContent: 'Fatto', onclick: () => { stopRec(); closeMemo(); } })));
  const w = m.offsetWidth, h = m.offsetHeight; const L = !$('side').hidden && innerWidth >= 900 ? $('side').getBoundingClientRect().right + 12 : 12; m.style.left = Math.max(L, Math.min(innerWidth - w - 12, x - w / 2)) + 'px'; m.style.top = Math.max(64, y + h > innerHeight - 84 ? (up ?? y - 70) - h : y) + 'px';
}
function closeMemo() { if (!M) return; stopRec(); const { o } = M; if (o.t === 'text') endText(M); if (o.note !== undefined) { o.note = o.note.trim(); if (!o.note) delete o.note; } M = null; hush(); if ($('memo').contains(document.activeElement)) stage.cv.focus({ preventScroll: true }); $('memo').hidden = true; side(); }
let asking = false; // in attesa del permesso per il microfono
async function record() {
  if (!M || R || asking) return; const to = M, book = B; hush(); let stream;
  if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Questo browser non permette di registrare da qui. Prova con Chrome o Edge.');
  asking = true; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { console.warn(e.name); return toast(e.name === 'NotFoundError' ? 'Non trovo un microfono collegato.' : 'Il microfono è bloccato: consentilo dall’icona accanto all’indirizzo, poi riprova.', 6000); } finally { asking = false; }
  if (M !== to || B !== book || R) return stream.getTracks().forEach(t => t.stop());
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)), mr = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 48000 }), bits = [], t0 = performance.now(), ac = new AudioContext(), an = ac.createAnalyser(), buf = new Uint8Array(an.fftSize = 512); ac.createMediaStreamSource(stream).connect(an);
  const me = R = { mr, drop: false, end: 0 }; mr.ondataavailable = e => e.data.size && bits.push(e.data);
  mr.onstop = async () => {
    clearInterval(me.iv); stream.getTracks().forEach(t => t.stop()); ac.close(); if (R === me) R = null; const d = ((me.end || performance.now()) - t0) / 1000;
    if (!me.drop && bits.length && d > .4) { const v = { id: `voce:${book.b.id}:${Date.now().toString(36)}`, d: +d.toFixed(1), at: Date.now() }; try { await db.put('files', v.id, new Blob(bits, { type: mr.mimeType })); (to.o.v ??= []).push(v); await Promise.all([db.put('books', book.b.id, book.b), db.put('ann', book.b.id, book.P.ann)]); } catch (e) { fail(e); } if (B === book) { redraw(to.p); side(); } }
    if (M === to) paintMemo();
  };
  mr.start(1000); paintMemo();
  me.iv = setInterval(() => { an.getByteTimeDomainData(buf); const l = Math.max(...buf.map(v => Math.abs(v - 128))), r = $('memo').querySelector('.rec'); if (M !== to || !r?.classList.contains('on')) return; r.querySelector('time').textContent = mmss((performance.now() - t0) / 1000); r.querySelector('s').style.setProperty('--lv', Math.min(100, l * 1.6) + '%'); }, 90);
}
function stopRec(drop) { if (!R || R.mr.state === 'inactive') return; R.drop = drop === true; R.end = performance.now(); R.mr.stop(); R = null; }
// Alla chiusura del libro elimina gli audio che nessun segno usa più.
async function sweep(b, ann) { const used = JSON.stringify([ann, b.marks]), now = Date.now(); for (const k of await db.keys('files')) if (k.startsWith(`voce:${b.id}:`) && !used.includes(k) && now - parseInt(k.split(':')[2], 36) > 60000) await db.del('files', k); }
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { });
/* ---------- backup ---------- */
const mb = n => n > 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB', many = (n, a, b) => `${n} ${n === 1 ? a : b}`;
let copying = false;
async function backup() {
  if (copying) return; copying = true; $('dlg').close(); toast('Preparo il backup…', 0);
  try {
    const r = await exportAll(S, (i, n) => toast(`Preparo il backup, ${i + 1} di ${n}…`, 0)), u = URL.createObjectURL(r.blob), d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    el('a', { href: u, download: `Leggio backup ${day}.zip` }).click(); setTimeout(() => URL.revokeObjectURL(u), 120000); await db.put('kv', 'backup', Date.now()); toast(`Backup pronto: ${many(r.books, 'libro', 'libri')}, ${many(r.voices, 'registrazione', 'registrazioni')}, ${mb(r.blob.size)}. Lo trovi nei download.`, 8000);
  } catch (e) { console.error(e); toast(e.message === 'troppo grande' ? 'Lo scaffale supera i 4 GB: togli qualche libro e riprova.' : 'Non riesco a creare il backup.', 7000); } finally { copying = false; }
}
async function restore(file) {
  if (copying) return; copying = true; $('dlg').close(); toast('Leggo il backup…', 0);
  try {
    const r = await importAll(file, (i, n) => toast(`Ripristino il libro ${i + 1} di ${n}…`, 0)), ok = { light: ['giorno', 'sera', 'candela'], paper: ['bianca', 'avorio', 'antica'], room: Object.keys(ROOMS), ghost: ['si', 'no'], turn: ['animata', 'rapida', 'nessuna'], view: ['libro', 'pdf'], win: ['si', 'no'] };
    for (const k in ok) if (ok[k].includes(r.look[k])) S[k] = r.look[k]; if (r.look.bright >= .6 && r.look.bright <= 1.4) S.bright = r.look.bright; await db.put('kv', 'look', S);
    books = (await db.all('books')).sort((a, b) => a.at - b.at); look(); shelf(); side(); toast(`Ripristino finito: ${many(r.added, 'libro aggiunto', 'libri aggiunti')}, ${many(r.merged, 'già presente e unito', 'già presenti e uniti')}, ${many(r.voices, 'registrazione', 'registrazioni')}.${r.bad.length ? ' Non recuperati: ' + r.bad.join(', ') + '.' : ''}`, 9000);
  } catch (e) { console.warn(e.message); books = (await db.all('books')).sort((a, b) => a.at - b.at); shelf(); toast(e.name === 'QuotaExceededError' ? 'Spazio del browser esaurito: il ripristino si è fermato a metà. Libera spazio e riprova.' : 'Questo file non è un backup di Leggio, oppure è danneggiato.', 8000); } finally { copying = false; }
}
async function backupBox() {
  const at = await db.get('kv', 'backup'); dialog(el('h2', { textContent: 'Backup' }), el('p', { textContent: 'Salva in un solo file zip tutti i libri, i segni, i segnalibri, le note scritte, le registrazioni e le impostazioni. I PDF e gli audio si aprono anche senza Leggio.' }), el('p', { textContent: 'Per passare a un altro dispositivo, apri lì Leggio e ripristina il file. I libri che ci sono già vengono uniti, non sostituiti.' }),
    el('p', { textContent: at ? 'Ultimo backup: ' + new Date(at).toLocaleString('it-IT', { dateStyle: 'long', timeStyle: 'short' }) + '.' : 'Non hai ancora fatto un backup da questo browser.' }), el('div', { className: 'acts' }, btn('Salva backup', backup), btn('Ripristina da un file', () => $('zip').click(), 1)));
}
$('zip').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); };
const on = { backup: backupBox, view: () => setView(S.view === 'pdf' ? 'libro' : 'pdf'), back: closeBook, toc: () => openSide(), find: () => openSide(true), name: details, info: details, add: () => $('file').click(), add2: () => $('file').click(), mark: flag, light: () => { $('lightpop').hidden = !$('lightpop').hidden; }, full, prev: () => next(-1), next: () => next(1), pg: askPage, undo: () => history('undo', 'redo', true), redo: () => history('redo', 'undo', false), zoom: () => toggleZoom() };
for (const k in on) $(k).onclick = on[k];
$('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
addEventListener('keydown', e => {
  if ($('dlg').open) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), typing = e.target.matches('input');
  if (k === 'escape') { if (M) { stopRec(); closeMemo(); } else if (!$('side').hidden || !$('lightpop').hidden) { $('side').hidden = $('lightpop').hidden = true; if ($('q').value) { $('q').value = ''; searchRun++; B?.P.clearSearch(); } } else if (tool) setTool(null); else if (B && stage.zoom > 1.02) toggleZoom(); else closeBook(); return; }
  if (c && k === 'f' && B) { e.preventDefault(); openSide(true); return; } if (typing || e.target.matches('textarea')) return;
  if (!B) { if (k === 'arrowright') step(1); else if (k === 'arrowleft') step(-1); else if (k === 'enter' && e.target === document.body && books[sel]) openBook(books[sel]); return; }
  if (c) { if (k === 'z') { e.preventDefault(); e.shiftKey ? on.redo() : on.undo(); } else if (k === 'y') { e.preventDefault(); on.redo(); } return; } if (e.altKey) return;
  const t = Object.keys(TI)[k === 't' ? 6 : '1234567'.indexOf(k)]; if (t) setTool(tool === t ? null : t);
  else if (stage.flat && ['arrowdown', 'arrowup', 'pagedown', 'pageup', ' '].includes(k) && !(k === ' ' && e.target.matches('button'))) { e.preventDefault(); const u = k === 'arrowup' || k === 'pageup' || e.shiftKey; stage.cv.scrollBy({ top: (u ? -1 : 1) * (k.startsWith('arrow') ? 90 : stage.cv.clientHeight * .85) }); }
  else if (['arrowright', 'pagedown'].includes(k) || (k === ' ' && !e.target.matches('button'))) { e.preventDefault(); next(1); } else if (['arrowleft', 'pageup'].includes(k)) { e.preventDefault(); next(-1); }
  else if (k === 'home') goPage(1); else if (k === 'end') goPage(B.P.n); else if (k === 'b') flag(); else if (k === 'r') { if (R) stopRec(); else { if (!M) flag(); record(); } } else if (k === 'f') full(); else if (k === 'v') on.view(); else if (k === 'z') toggleZoom();
});
let dg = 0; addEventListener('dragenter', e => { e.preventDefault(); if (e.dataTransfer?.types.includes('Files')) { dg++; $('drop').hidden = false; } }); addEventListener('dragover', e => e.preventDefault()); addEventListener('dragleave', () => { if (--dg <= 0) { dg = 0; $('drop').hidden = true; } });
addEventListener('drop', e => { e.preventDefault(); dg = 0; $('drop').hidden = true; const f = [...e.dataTransfer.files]; if (f.length) { closeBook(); const z = f.find(x => /\.zip$/i.test(x.name)); z ? restore(z) : addFiles(f); } });
addEventListener('resize', () => { shelf(); if (B) { stage.resize(); mode(); stage.zoomed(); } });
(async () => {
  await db.openStore(); S = { ...S, ...await db.get('kv', 'look') }; if (S.light === 'finestra') { S.light = 'giorno'; S.win = 'si'; } if (!ROOMS[S.room]) S.room = 'bordeaux'; books = (await db.all('books')).sort((a, b) => a.at - b.at); look(); mode(); shelf();
  if (!books.length && !await db.get('kv', 'sample')) { const s = Uint8Array.from(atob($('sample').textContent), c => c.charCodeAt(0)); await addFiles([new File([s], 'Pinocchio.pdf', { type: 'application/pdf' })], true); await db.put('kv', 'sample', true); }
  if (!db.persistent) toast('Il browser blocca l’archivio locale: i libri resteranno solo finché questa finestra è aperta.', 9000);
  document.fonts?.ready.then(shelf);
})();
