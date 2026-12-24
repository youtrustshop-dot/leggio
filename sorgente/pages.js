// PDF -> pagine di carta: rendering, trasparenza del verso, inchiostro, ricerca.
import * as pdfjs from 'pdfjs-dist';
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let assets;
const asset = n => { assets ??= JSON.parse(document.getElementById('assets').textContent); if (!assets[n]) throw Error('manca ' + n); return b64(assets[n]); };
class CMaps { async fetch({ name }) { return { cMapData: asset(name + '.bcmap'), isCompressed: true }; } }
class Files { async fetch({ filename }) { return asset(filename); } }
let worker;
export async function openPdf(data) {
  if (!worker) {
    const url = URL.createObjectURL(new Blob([document.getElementById('pdfworker').textContent], { type: 'text/javascript' }));
    worker = new pdfjs.PDFWorker({ port: new Worker(url) });
  }
  const task = pdfjs.getDocument({ data, worker, CMapReaderFactory: CMaps, StandardFontDataFactory: Files, WasmFactory: Files, useWorkerFetch: false, isEvalSupported: false });
  task.onPassword = (cb, why) => {
    const p = prompt(why === 2 ? 'Password errata. Riprova:' : 'Questo PDF è protetto. Password:');
    if (p === null) task.destroy(); else cb(p);
  };
  return task.promise;
}
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
let grain;
function paperGrain() {
  if (grain) return grain;
  grain = canvas(256, 256); const c = grain.getContext('2d'), d = c.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = 236 + Math.random() * 19; d.data[i] = v; d.data[i + 1] = v - 1; d.data[i + 2] = v - 4; d.data[i + 3] = 255; }
  c.putImageData(d, 0, 0); c.globalAlpha = .07;
  for (let i = 0; i < 90; i++) { c.strokeStyle = i % 2 ? '#8a6a3a' : '#fff'; c.beginPath(); const x = Math.random() * 256, y = Math.random() * 256; c.moveTo(x, y); c.quadraticCurveTo(x + 9, y + 4, x + Math.random() * 24 - 12, y + Math.random() * 18 - 9); c.stroke(); }
  return grain;
}
export const PAPERS = { avorio: '#fbf1dc', bianca: '#fdfcf8', antica: '#f0dcb4' };
export const TOOLS = {
  pen: { w: .0024, c: '#1d2a5c' }, pencil: { w: .0021, c: '#4a4744', a: .72 },
  yellow: { w: .021, c: '#ffe940', m: 1 }, pink: { w: .021, c: '#ff93c4', m: 1 }, under: { w: .0028, c: '#c0281c' }, text: { w: 0, c: '#1d2a5c' }
};
// Casella di testo: x, y, w, s (corpo) in altezze di pagina, c colore, bg foglietto, txt.
export const INKS = { blu: '#1d2a5c', nero: '#24201d', rosso: '#b3261a' }, SIZES = { piccolo: .017, medio: .022, grande: .031 };
let ruler; const PAD = .008, LEAD = 1.32;
export function textBox(o) {
  const key = [o.txt, o.w, o.s].join('|'); if (o === textBox.o && key === textBox.key) return textBox.v;
  ruler ??= canvas(1, 1).getContext('2d'); ruler.font = '500 100px Spectral, Georgia, serif'; const max = (o.w - PAD * 2) / o.s * 100, lines = [], wide = s => ruler.measureText(s).width > max;
  for (const par of o.txt.split('\n')) {
    let l = ''; for (let w of par.split(/(?<=\s)/)) { if (l && wide((l + w).trimEnd())) { lines.push(l); l = ''; } while (wide(w.trimEnd()) && w.length > 1) { let i = w.length - 1; while (i > 1 && wide(w.slice(0, i))) i--; lines.push(w.slice(0, i)); w = w.slice(i); } l += w; } lines.push(l);
  }
  const v = { lines, h: lines.length * o.s * LEAD + PAD * 2 }; Object.assign(textBox, { o, key, v }); return v;
}
function drawText(c, o, H, frame) {
  const { lines, h } = textBox(o), x = o.x * H, y = o.y * H; c.save(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  if (o.bg) { c.shadowColor = '#0005'; c.shadowBlur = .008 * H; c.shadowOffsetY = .002 * H; c.fillStyle = '#fff3b8'; c.fillRect(x, y, o.w * H, h * H); c.shadowColor = 'transparent'; }
  c.fillStyle = INKS[o.c] || INKS.blu; c.font = `500 ${o.s * H}px Spectral, Georgia, serif`; c.textBaseline = 'alphabetic'; lines.forEach((l, i) => c.fillText(l, x + PAD * H, y + (PAD + o.s * (LEAD * i + 1)) * H));
  if (frame) { c.strokeStyle = '#a5481a'; c.lineWidth = .0013 * H; c.setLineDash([.006 * H, .004 * H]); c.strokeRect(x, y, o.w * H, h * H); c.setLineDash([]); c.fillStyle = '#a5481a'; c.fillRect((o.x + o.w - .004) * H, (o.y + h / 2 - .012) * H, .008 * H, .024 * H); }
  c.restore();
}
// Un segno è a mano libera (p: punti) oppure agganciato al testo (r: rettangoli di riga, q: citazione).
export function hits(s, x, y, tol) {
  if (s.t === 'text') return x > s.x - tol && x < s.x + s.w + tol && y > s.y - tol && y < s.y + textBox(s).h + tol;
  if (s.r) return s.r.some(r => x > r[0] - tol && x < r[0] + r[2] + tol && y > r[1] - tol && y < r[1] + r[3] + tol);
  const w = TOOLS[s.t]?.m ? .009 : 0;
  return s.p.some((a, i) => { const b = s.p[i + 1] || a, dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < tol + w; });
}
export const noted = o => !!(o.note || o.v?.length);
function badge(c, x, y, H, voice) {
  const r = .0125 * H; c.save(); c.translate(x, y); c.fillStyle = '#7a1f16'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = '#ffe6b8'; c.lineWidth = r * .17; c.lineCap = 'round';
  if (voice) { c.beginPath(); c.roundRect(-r * .22, -r * .62, r * .44, r * .8, r * .22); c.fill(); c.beginPath(); c.arc(0, -r * .05, r * .42, .15, Math.PI - .15); c.moveTo(0, r * .38); c.lineTo(0, r * .62); c.stroke(); }
  else { c.beginPath(); for (const k of [-.32, 0, .32]) { c.moveTo(-r * .45, r * k); c.lineTo(r * (k > .1 ? .15 : .45), r * k); } c.stroke(); }
  c.restore();
}
function ribbon(c, W, H, right, o) {
  const w = .026 * H, h = .1 * H, x = right ? W - w * 2.6 : w * 1.6; c.save(); c.shadowColor = '#0007'; c.shadowBlur = .008 * H; c.shadowOffsetY = .003 * H;
  c.fillStyle = '#b3261a'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w, h); c.lineTo(x + w / 2, h - w * .55); c.lineTo(x, h); c.fill(); c.shadowColor = 'transparent';
  c.fillStyle = '#ffffff26'; c.fillRect(x + w * .12, 0, w * .1, h * .8); c.fillRect(x + w * .78, 0, w * .1, h * .8); c.restore();
  if (noted(o)) badge(c, x + w / 2, h * .45, H, o.v?.length);
}
export const onRibbon = (x, y, W, right) => { const w = .026, a = right ? W - w * 2.6 : w * 1.6; return y < .105 && x > a - .008 && x < a + w + .008; };
function drawStroke(c, s, H) {
  const t = TOOLS[s.t], p = s.p; if (!t) return;
  if (s.r) {
    c.save(); c.fillStyle = t.c;
    if (t.m) { c.globalCompositeOperation = 'multiply'; for (const r of s.r) { c.beginPath(); c.roundRect((r[0] - .002) * H, r[1] * H, (r[2] + .004) * H, r[3] * H, .003 * H); c.fill(); } }
    else for (const r of s.r) c.fillRect(r[0] * H, (r[1] + r[3] * .93) * H, r[2] * H, t.w * H);
    c.restore(); return;
  }
  if (!p?.length) return;
  c.save(); c.lineCap = t.m ? 'butt' : 'round'; c.lineJoin = 'round'; c.lineWidth = t.w * H; c.strokeStyle = t.c; c.globalAlpha = t.a ?? 1;
  if (t.m) c.globalCompositeOperation = 'multiply';
  c.beginPath(); c.moveTo(p[0][0] * H, p[0][1] * H);
  if (p.length === 1) c.lineTo(p[0][0] * H + .5, p[0][1] * H);
  for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0] * H, p[i][1] * H, (p[i][0] + p[i + 1][0]) / 2 * H, (p[i][1] + p[i + 1][1]) / 2 * H);
  if (p.length > 1) c.lineTo(p.at(-1)[0] * H, p.at(-1)[1] * H);
  c.stroke(); c.restore();
}
const fold = s => [...s].map(ch => ch.normalize('NFD')[0].toLowerCase()).map(ch => ch.length === 1 ? ch : ' ').join('');

export class Pages {
  constructor(pdf, aspect, ann, opts) {
    Object.assign(this, { pdf, n: pdf.numPages, aspect, ann, ...opts });
    this.recs = new Map(); this.texts = new Map(); this.marks = null; this.queue = []; this.busy = false; this.dead = false;
  }
  partner(p) { const q = p % 2 ? p + 1 : p - 1; return q >= 1 && q <= this.n ? q : 0; }
  rec(p) {
    let r = this.recs.get(p);
    if (!r) { r = { p, h: 0, src: null, out: canvas(300 * this.aspect, 300), used: 0 }; this.recs.set(p, r); this.compose(r); }
    r.used = performance.now(); return r;
  }
  compose(r) {
    const { out, p } = r, c = out.getContext('2d'), W = out.width, H = out.height;
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (this.plain) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); }
    else if (p < 1 || p > this.n) { c.fillStyle = this.endpaper; c.fillRect(0, 0, W, H); }
    else { c.fillStyle = PAPERS[this.paper] || PAPERS.avorio; c.fillRect(0, 0, W, H); }
    c.globalCompositeOperation = 'multiply'; if (!this.plain) { c.fillStyle = c.createPattern(paperGrain(), 'repeat'); c.fillRect(0, 0, W, H); }
    const back = this.recs.get(this.partner(p));
    if (this.ghost && !this.plain && r.src && back?.src) { c.save(); c.globalAlpha = .075; c.translate(W, 0); c.scale(-1, 1); c.drawImage(back.src, 0, 0, W, H); c.restore(); }
    if (r.src) c.drawImage(r.src, 0, 0, W, H);
    for (const m of this.marks?.get(p) || []) { c.fillStyle = '#ffb347'; c.fillRect(m[0] * H, m[1] * H, m[2] * H, m[3] * H); }
    for (const s of this.ann[p] || []) s.t === 'text' ? drawText(c, s, H, this.frames) : drawStroke(c, s, H);
    if (r.live) r.live.t === 'text' ? drawText(c, r.live, H, true) : drawStroke(c, r.live, H);
    c.globalCompositeOperation = 'source-over';
    for (const s of this.ann[p] || []) if (noted(s)) { const [x, y] = this.badgeAt(s, p); badge(c, x * H, y * H, H, s.v?.length); }
    const bm = this.bookmark?.(p); if (bm) ribbon(c, W, H, p % 2, bm);
    this.onchange?.(r);
  }
  // Il bollino della nota sta nel margine esterno, all'altezza del segno.
  badgeAt(s, p) { return [p % 2 ? this.aspect - .03 : .03, Math.max(.02, s.t === 'text' ? s.y + .015 : s.r ? s.r[0][1] + s.r[0][3] / 2 : s.p[0][1])]; }
  refresh() { for (const r of this.recs.values()) this.compose(r); }
  want(list, h) {
    this.queue = list.filter(p => p >= 1 && p <= this.n).map(p => [p, h]); this.pump();
    if (this.recs.size > 16) { const keep = new Set(list); [...this.recs.values()].filter(r => !keep.has(r.p)).sort((a, b) => a.used - b.used).slice(0, this.recs.size - 14).forEach(r => { this.recs.delete(r.p); this.ondrop?.(r); }); }
  }
  async pump() {
    if (this.busy) return; this.busy = true;
    while (this.queue.length && !this.dead) {
      const [p, h] = this.queue.shift(), r = this.rec(p); if (r.h >= h) continue;
      try {
        const page = await this.pdf.getPage(p), W = Math.round(h * this.aspect), { vp, ox, oy } = this.fit(page, h);
        const src = canvas(W, h), x = src.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, h);
        await page.render({ canvas: src, canvasContext: x, viewport: vp, transform: [1, 0, 0, 1, ox, oy], background: '#fff' }).promise;
        if (this.dead) break;
        r.src = src; r.h = h; r.out = canvas(W, h); r.resized = true; this.compose(r);
        const b = this.recs.get(this.partner(p)); if (b?.src) this.compose(b);
      } catch (e) { if (!this.dead) { console.error('pagina', p, e); r.h = h; this.onfail?.(p); } }
    }
    this.busy = false;
  }
  fit(page, h) {
    const v = page.getViewport({ scale: 1 }), s = Math.min(h * this.aspect / v.width, h / v.height), vp = page.getViewport({ scale: s });
    return { vp, ox: (h * this.aspect - vp.width) / 2, oy: (h - vp.height) / 2 };
  }
  async text(p) {
    if (!this.texts.has(p)) {
      const page = await this.pdf.getPage(p), tc = await page.getTextContent(), items = []; let s = '';
      for (const it of tc.items) { if (it.str === undefined) continue; items.push([s.length, it]); s += it.str + (it.hasEOL ? ' ' : ''); }
      const t = { s, f: fold(s), items, page, styles: tc.styles }; this.texts.set(p, t); (this.ready ??= new Map()).set(p, t);
    }
    return this.texts.get(p);
  }
  async search(q, onhit, alive) {
    const f = fold(q.trim()); this.marks = new Map(); if (f.length < 2) { this.refresh(); return 0; }
    let total = 0;
    for (let p = 1; p <= this.n && alive() && !this.dead; p++) {
      let t; try { t = await this.text(p); } catch { continue; }
      if (!alive()) return total;
      const boxes = []; let i = -1, first = -1, count = 0;
      while ((i = t.f.indexOf(f, i + 1)) >= 0) { if (first < 0) first = i; count++; this.boxes(t, i, i + f.length, boxes); }
      if (count) { total += count; this.marks.set(p, boxes); onhit(p, count, t.s.slice(Math.max(0, first - 32), first), t.s.slice(first, first + f.length), t.s.slice(first + f.length, first + f.length + 48)); const r = this.recs.get(p); if (r) this.compose(r); }
    }
    return total;
  }
  // Larghezze relative dei caratteri: il PDF dà solo la larghezza di ogni frammento.
  frac(t, it, i) {
    if (!it.cum) { const c = (this.mc ??= canvas(1, 1).getContext('2d')), f = t.styles[it.fontName]?.fontFamily || 'serif'; c.font = '40px ' + f; let s = 0; it.cum = [0]; for (const ch of it.str.split('')) it.cum.push(s += c.measureText(ch).width || 1); }
    return it.cum[i] / (it.cum.at(-1) || 1);
  }
  // Carattere più vicino a un punto della pagina; null se lì non c'è testo.
  caret(p, x, y, tol) {
    const t = this.ready?.get(p); if (!t) return null;
    t.lines ??= t.items.filter(([, it]) => it.str.trim() && it.width).map(([at, it]) => { const o = []; this.boxes(t, at, at + it.str.length, o); return [at, it, o[0]]; });
    let best = null, bd = 1e9;
    for (const l of t.lines) { const [bx, by, bw, bh] = l[2], dx = Math.max(bx - x, 0, x - bx - bw), dy = Math.max(by - y, 0, y - by - bh), k = dx + dy * 4; if (k < bd) { bd = k; best = l; } }
    if (!best || bd > tol) return null;
    const [at, it, [bx, , bw]] = best, f = (x - bx) / bw; let i = 0; while (i < it.str.length - 1 && this.frac(t, it, i + 1) < f) i++;
    return at + i;
  }
  // Dal carattere a al carattere b, a parole intere: un rettangolo per riga più la citazione.
  range(p, a, b) {
    const t = this.ready.get(p); if (a > b) [a, b] = [b, a]; const word = c => c && /[\p{L}\p{N}'’]/u.test(c);
    if (word(t.s[a])) while (a > 0 && word(t.s[a - 1])) a--; if (word(t.s[b])) while (word(t.s[b + 1])) b++;
    const raw = [], out = []; this.boxes(t, a, b + 1, raw);
    for (const r of raw) { const l = out.at(-1); if (l && Math.abs(l[1] + l[3] / 2 - r[1] - r[3] / 2) < Math.min(l[3], r[3]) * .6 && r[0] > l[0] - .002 && r[0] - l[0] - l[2] < .06) { const y = Math.min(l[1], r[1]), e = Math.max(l[1] + l[3], r[1] + r[3]); l[2] = Math.max(l[2], r[0] + r[2] - l[0]); l[1] = y; l[3] = e - y; } else out.push([...r]); }
    return { r: out.map(r => r.map(v => +v.toFixed(4))), q: t.s.slice(a, b + 1).replace(/\s+/g, ' ').trim() };
  }
  boxes(t, a, b, out) {
    const { vp, ox, oy } = this.fit(t.page, 1);
    for (const [at, it] of t.items) {
      const n = it.str.length, s = Math.max(a, at), e = Math.min(b, at + n); if (e <= s || !it.width) continue;
      const m = it.transform, k = Math.hypot(m[0], m[1]) || 1, dx = m[0] / k, dy = m[1] / k, hh = Math.hypot(m[2], m[3]);
      const P = (u, v) => vp.convertToViewportPoint(m[4] + dx * u - dy * v, m[5] + dy * u + dx * v);
      const [x0, y0] = P(it.width * this.frac(t, it, s - at), -hh * .25), [x1, y1] = P(it.width * this.frac(t, it, e - at), hh * .9);
      out.push([Math.min(x0, x1) + ox, Math.min(y0, y1) + oy, Math.abs(x1 - x0), Math.abs(y1 - y0)]);
    }
  }
  clearSearch() { if (this.marks) { this.marks = null; this.refresh(); } }
  close() { this.dead = true; this.queue = []; for (const r of this.recs.values()) this.ondrop?.(r); this.recs.clear(); this.pdf.loadingTask.destroy(); }
}
export async function makeCover(pdf) {
  const page = await pdf.getPage(1), v = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 760 / v.height });
  const c = canvas(vp.width, vp.height), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  await page.render({ canvas: c, canvasContext: x, viewport: vp }).promise;
  const s = canvas(40, 40), y = s.getContext('2d', { willReadFrequently: true }); y.drawImage(c, 0, 0, 40, 40);
  const d = y.getImageData(0, 0, 40, 40).data, bins = {};
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0; if (sat < .25 || mx < 40) continue;
    const k = [r >> 5, g >> 5, b >> 5].join(), o = bins[k] ??= [0, 0, 0, 0]; o[0] += r; o[1] += g; o[2] += b; o[3]++;
  }
  const top = Object.values(bins).sort((a, b) => b[3] - a[3])[0];
  return { cover: c.toDataURL('image/jpeg', .85), color: top && top[3] > 60 ? top.slice(0, 3).map(v => Math.round(v / top[3])) : null, aspect: v.width / v.height };
}
