// Vista «solo PDF»: pagine bianche in colonna, senza carta né luci. Offre a main.js gli stessi comandi di Stage.
const GAP = 16, TOP = 70, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Flat {
  constructor(host) { Object.assign(this, { cv: host, flat: true, single: true, turn: null, zoom: 1, view: {}, pan: { set() { } }, spec: { w: .7 }, n: 1, page: 1, nodes: new Map(), active: false, seen: '' }); this.inner = host.firstElementChild; host.addEventListener('scroll', () => this.sync(), { passive: true }); }
  get k() { return this.page >> 1; } get side() { return this.page % 2 ? 1 : -1; } set side(v) { }
  center() { return 0; } finish() { } release() { } drag() { } setLook() { } drop(r) { this.nodes.get(r.p)?.replaceChildren(); }
  changed(r) { const d = this.nodes.get(r.p); if (d && d.firstChild !== r.out) d.replaceChildren(r.out); }
  setBook({ aspect, pages }) { this.spec.w = clamp(aspect, .4, 2.2); this.n = pages; this.zoom = 1; this.nodes.forEach(d => d.remove()); this.nodes.clear(); this.seen = ''; this.layout(); }
  layout() {
    const W = this.cv.clientWidth, w = this.spec.w; this.w = Math.min(W - 24, w > 1 ? 1200 : 880) * this.zoom; this.h = this.w / w; this.left = Math.max(12, (W - this.w) / 2);
    this.inner.style.width = Math.max(W, this.w + 24) + 'px'; this.inner.style.height = TOP + this.n * (this.h + GAP) + 74 + 'px'; this.nodes.forEach((d, p) => this.put(d, p));
  }
  put(d, p) { d.style.cssText = `left:${this.left}px;top:${this.y(p)}px;width:${this.w}px;height:${this.h}px`; }
  y(p) { return TOP + (p - 1) * (this.h + GAP); }
  at(y) { return clamp(Math.floor((y - TOP) / (this.h + GAP)) + 1, 1, this.n); }
  list() { const t = this.cv.scrollTop, H = this.cv.clientHeight, a = this.at(t), b = this.at(t + H), l = []; for (let p = a; p <= b; p++) l.push(p); l.push(b + 1, a - 1); return l.filter(p => p >= 1 && p <= this.n).slice(0, 14); }
  spread(k, get, page) { this.get = get; this.page = page; this.scrollTo(page); this.sync(); }
  scrollTo(p, y = 0) { this.cv.scrollTop = this.y(p) - 62 + (y ? Math.max(0, y * this.h - this.cv.clientHeight * .3) : 0); this.page = p; this.lock = this.cv.scrollTop; this.sync(); this.onpage?.(); }
  sync() {
    if (!this.active || !this.get) return; const l = this.list(), key = l.join(), t = this.cv.scrollTop;
    if (key !== this.seen) { this.seen = key; this.nodes.forEach((d, p) => { if (!l.includes(p)) { d.remove(); this.nodes.delete(p); } }); for (const p of l) if (!this.nodes.has(p)) { const d = document.createElement('div'); this.put(d, p); this.nodes.set(p, d); d.append(this.get(p).out); this.inner.append(d); } this.onneed?.(); }
    if (Math.abs(t - (this.lock ?? -9)) < 2) return; this.lock = null; const p = this.at(t + this.cv.clientHeight * .4); if (p !== this.page) { this.page = p; this.onpage?.(); }
  }
  resize() { const f = (this.cv.scrollTop - this.y(this.page)) / this.h; this.layout(); this.cv.scrollTop = this.y(this.page) + f * this.h; this.seen = ''; this.sync(); }
  zoomTo(z, x = innerWidth / 2, y = innerHeight / 2) {
    const b = this.cv.getBoundingClientRect(), px = x - b.left, py = y - b.top, p = this.at(this.cv.scrollTop + py), u = (this.cv.scrollLeft + px - this.left) / this.w, v = (this.cv.scrollTop + py - this.y(p)) / this.h;
    this.zoom = clamp(z, .4, 5); this.layout(); this.cv.scrollLeft = this.left + u * this.w - px; this.cv.scrollTop = this.y(p) + v * this.h - py; this.lock = null; this.sync();
  }
  panBy(dx, dy) { this.cv.scrollLeft -= dx; this.cv.scrollTop -= dy; }
  pageHeightPx() { return this.h * Math.min(devicePixelRatio || 1, 2); }
  pick(x, y) { const b = this.inner.getBoundingClientRect(), p = this.at(y - b.top), u = (x - b.left - this.left) / this.h, v = (y - b.top - this.y(p)) / this.h; return u < 0 || u > this.spec.w || v < 0 || v > 1 ? null : { p, right: p % 2 === 1, x: u, y: v }; }
}
