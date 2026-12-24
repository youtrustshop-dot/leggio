// Il libro aperto sul tavolo: geometria, luce, voltata delle pagine.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const N = 44, BASE = .016, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
function noiseTex(draw, size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
const LIGHTS = {
  giorno: { key: '#fffaf0', ki: 3.7, sky: '#eef3ff', gr: '#b8a68c', ai: 1.65, lit: false },
  finestra: { key: '#ffe9c4', ki: 7.4, sky: '#e6ecf8', gr: '#b8a68c', ai: 1.25, lit: false },
  sera: { key: '#ffe6c6', ki: 7.6, sky: '#ffe2bd', gr: '#6b4a30', ai: 1.05, lit: false },
  candela: { key: '#ffc684', ki: 6.6, sky: '#ffc98c', gr: '#3a2015', ai: .36, lit: true }
};
export class Stage {
  constructor(cv) {
    this.cv = cv; const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NeutralToneMapping;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(28, 1, .05, 40);
    this.zoom = 1; this.pan = new T.Vector2(); this.view = { z: .82, x: 0, y: 0, a: .42 }; this.side = 1; this.texs = new Map(); this.bright = 1; this.active = false; this.mode = 'sera';
    const pm = new T.PMREMGenerator(r); this.env = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
    this.hemi = new T.HemisphereLight(); this.hemi.position.set(0, 0, 1); this.scene.add(this.hemi);
    const k = this.key = new T.SpotLight('#fff', 2, 0, .85, 1, 1.1); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -.0004; k.shadow.normalBias = .006; k.shadow.radius = 5; k.shadow.camera.near = .5; k.shadow.camera.far = 9; this.scene.add(k, k.target);
    const leather = noiseTex((c, s) => { c.fillStyle = '#808080'; c.fillRect(0, 0, s, s); for (let i = 0; i < 9000; i++) { const x = Math.random() * s, y = Math.random() * s, q = 2 + Math.random() * 5; c.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.10)`; for (const ox of [0, x > s - 9 ? -s : 0]) for (const oy of [0, y > s - 9 ? -s : 0]) { c.beginPath(); c.ellipse(x + ox, y + oy, q, q * .6, Math.random() * 3, 0, 7); c.fill(); } } }); leather.repeat.set(9, 9);
    this.tableMat = new T.MeshStandardMaterial({ roughness: .72, bumpMap: leather, bumpScale: .6 });
    const table = new T.Mesh(new T.PlaneGeometry(16, 16), this.tableMat); table.receiveShadow = true; this.scene.add(table);
    const cloth = noiseTex((c, s) => { c.fillStyle = '#888'; c.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 4) for (let j = 0; j < s; j += 4) { const v = ((i + j) / 4 % 2 ? 175 : 85) + Math.random() * 50; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(i, j, 3, 3); } }, 256); cloth.repeat.set(5, 5);
    this.clothMat = new T.MeshStandardMaterial({ roughness: .85, bumpMap: cloth, bumpScale: .5 });
    const edge = noiseTex((c, s) => { for (let y = 0; y < s; y++) { const v = 168 + Math.random() * 78; c.fillStyle = `rgb(${v},${v * .93},${v * .79})`; c.fillRect(0, y, s, 1); } }, 256); edge.colorSpace = T.SRGBColorSpace;
    this.edgeMat = new T.MeshStandardMaterial({ map: edge, roughness: .95, side: T.DoubleSide });
    this.book = new T.Group(); this.scene.add(this.book);
    this.L = this.sheet(-1); this.R = this.sheet(1); this.leaf = this.makeLeaf(); this.blockL = this.block(); this.blockR = this.block();
    this.book.add(this.L, this.R, this.leaf, this.blockL, this.blockR);
    this.prop(); this.ray = new T.Raycaster(); this.dirty = true;
    this.spec = { w: .7, T: .05, K: 1 }; this.k = 0; this.turn = null;
    new ResizeObserver(() => this.resize()).observe(cv.parentElement);
    this.last = performance.now(); requestAnimationFrame(t => this.tick(t));
  }
  pageMat(side) { return new T.MeshStandardMaterial({ roughness: .93, side, shadowSide: T.DoubleSide }); }
  strip(rows, flip, uvf) { // griglia u × rows
    const g = new T.BufferGeometry(), n = (N + 1) * rows, uv = new Float32Array(n * 2), ix = [];
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
    for (let j = 0; j < rows; j++) for (let i = 0; i <= N; i++) { const a = j * (N + 1) + i; uv.set(uvf(i / N, j / (rows - 1)), a * 2); if (j < rows - 1 && i < N) { const b = a + 1, c = a + N + 1, d = c + 1; flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); } }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  }
  sheet(s) { const m = new T.Mesh(this.strip(2, s < 0, (u, v) => [s < 0 ? 1 - u : u, v]), this.pageMat(T.FrontSide)); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; return m; }
  makeLeaf() {
    const g = new T.Group(), a = this.strip(2, false, (u, v) => [u, v]), b = this.strip(2, false, (u, v) => [1 - u, v]);
    b.setAttribute('position', a.attributes.position);
    this.lf = new T.Mesh(a, this.pageMat(T.FrontSide)); this.lb = new T.Mesh(b, this.pageMat(T.BackSide));
    for (const m of [this.lf, this.lb]) { m.receiveShadow = true; m.frustumCulled = false; g.add(m); } this.lf.castShadow = true; g.visible = false; return g;
  }
  block() { const g = new T.Group(); g.parts = [0, 1, 2].map(() => { const m = new T.Mesh(this.strip(2, false, (u, v) => [u, v]), this.edgeMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; }); return g; }
  prop() {
    const g = this.candle = new T.Group(), brass = new T.MeshStandardMaterial({ color: '#c9974a', metalness: 1, roughness: .27, envMap: this.env, envMapIntensity: .7 }); this.brass = brass;
    const lathe = (p, m, s = 64) => { const o = new T.Mesh(new T.LatheGeometry(p.map(q => new T.Vector2(...q)), s), m); o.rotation.x = Math.PI / 2; o.castShadow = true; g.add(o); return o; };
    lathe([[0, .003], [.17, .003], [.2, .01], [.228, .04], [.225, .046], [.215, .042], [.19, .02], [.15, .012], [0, .012]], brass);
    lathe([[.03, .012], [.045, .02], [.034, .035], [.034, .07], [.052, .078], [.052, .084], [.03, .084]], brass);
    const h = new T.Mesh(new T.TorusGeometry(.06, .009, 14, 48), brass); h.position.set(-.09, -.27, .035); h.rotation.x = .25; h.castShadow = true; g.add(h);
    this.wax = new T.MeshStandardMaterial({ color: '#f1e3c4', roughness: .55, emissive: '#ff8a30', emissiveIntensity: 0 });
    lathe([[0, .08], [.03, .08], [.029, .2], [.026, .206], [.018, .198], [0, .2]], this.wax, 32);
    const wick = new T.Mesh(new T.CylinderGeometry(.0018, .0018, .02), new T.MeshBasicMaterial({ color: '#221' })); wick.rotation.x = Math.PI / 2; wick.position.z = .21; g.add(wick);
    const tex = noiseTex((c, s) => { const q = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); q.addColorStop(0, 'rgba(255,250,225,1)'); q.addColorStop(.07, 'rgba(255,214,120,.95)'); q.addColorStop(.17, 'rgba(255,150,50,.34)'); q.addColorStop(1, 'rgba(255,110,20,0)'); c.fillStyle = q; c.fillRect(0, 0, s, s); }, 256); tex.colorSpace = T.SRGBColorSpace;
    this.flame = new T.Sprite(new T.SpriteMaterial({ map: tex, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); this.flame.scale.setScalar(.42); this.flame.position.z = .235; g.add(this.flame); this.scene.add(g);
  }
  // Ombra di una finestra con qualche foglia: disegnata piccola, così l'ingrandimento la sfuma.
  windowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 112; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 112, 112);
    x.translate(56, 56); x.rotate(-.42); x.fillStyle = 'rgba(70,72,92,.62)'; for (const v of [-62, -25, 12, 49]) x.fillRect(v, -90, 5, 180); for (const v of [-58, -14, 30]) x.fillRect(-90, v, 180, 4);
    x.fillStyle = 'rgba(70,76,84,.5)'; for (let i = 0; i < 15; i++) { x.save(); x.translate(-46 + (i * 37 % 34), -52 + i * 3.1); x.rotate(i * 1.3); x.beginPath(); x.ellipse(0, 0, 8, 2.6, 0, 0, 7); x.fill(); x.restore(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
  }
  setLook({ light, table, bright, win }) {
    this.mode = LIGHTS[light] ? light : 'sera'; const l = LIGHTS[win && this.mode === 'giorno' ? 'finestra' : this.mode]; this.bright = bright;
    this.key.color.set(l.key); this.hemi.color.set(l.sky); this.hemi.groundColor.set(l.gr); this.key.intensity = l.ki * bright; this.hemi.intensity = l.ai * bright;
    this.key.map = win ? (this.win ??= this.windowTex()) : null;
    this.tableMat.color.set(table); this.flame.visible = l.lit; this.wax.emissiveIntensity = l.lit ? .35 : 0; this.brass.envMapIntensity = l.lit ? .35 : .75; this.dirty = true;
  }
  setBook({ aspect, pages, color }) {
    const w = clamp(aspect, .4, 2.2); this.spec = { w, T: clamp(.045 + pages * .00022, .05, .14), K: Math.max(1, Math.floor(pages / 2)) }; this.clothMat.color.set(color);
    this.boards?.forEach(b => { this.book.remove(b); b.geometry.dispose(); });
    const bw = w + .024 + this.spec.T * .8, mk = (x, wd) => { const s = new T.Shape(), hw = wd / 2, hh = .522, q = Math.min(.012, hw * .5); s.moveTo(-hw + q, -hh); s.lineTo(hw - q, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + q); s.lineTo(hw, hh - q); s.quadraticCurveTo(hw, hh, hw - q, hh); s.lineTo(-hw + q, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - q); s.lineTo(-hw, -hh + q); s.quadraticCurveTo(-hw, -hh, -hw + q, -hh); const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .009, bevelSize: .003, bevelThickness: .003, bevelSegments: 3 }), this.clothMat); m.position.set(x, 0, .003); m.castShadow = m.receiveShadow = true; this.book.add(m); return m; };
    const g = .012; this.boards = [mk(-(bw + g) / 2, bw - g), mk((bw + g) / 2, bw - g), mk(0, .03)]; this.boards[2].position.z = 0; this.boards[2].scale.z = .6;
    this.view = { z: .8, x: 0, y: 0, a: .62 }; this.zoom = 1; this.pan.set(0, 0); this.turn = null; this.leaf.visible = false; this.resize();
  }
  thick(k) { const t = clamp(k / this.spec.K); return [this.spec.T * t + .0015, this.spec.T * (1 - t) + .0015]; }
  profile(t, other) { const g = BASE + .5 * Math.min(t, other) + .003, top = BASE + t, w = this.spec.w, r = .085 * Math.min(1, w), b = Math.min(.017, .005 + t * .2); return u => g + (top - g) * (1 - Math.exp(-u / r)) + b * (u / r) * Math.exp(1 - u / r); }
  shape(k) {
    const { w } = this.spec, [tl, tr] = this.thick(k), pl = this.pl = this.profile(tl, tr), pr = this.pr = this.profile(tr, tl);
    const fill = (m, s, pf) => { const a = m.geometry.attributes.position; for (let i = 0; i <= N; i++) { const u = w * Math.pow(i / N, 1.0); for (let j = 0; j < 2; j++) a.setXYZ(j * (N + 1) + i, s * u, j - .5, pf(u)); } a.needsUpdate = true; m.geometry.computeVertexNormals(); };
    fill(this.L, -1, pl); fill(this.R, 1, pr);
    const blk = (b, s, pf, t) => {
      const top = pf(w), out = t * .8, uv = (m, v0) => { const q = m.geometry.attributes.uv; for (let i = 0; i <= N; i++) { q.setXY(i, i / N, 0); q.setXY(N + 1 + i, i / N, v0); } q.needsUpdate = true; };
      b.parts.forEach((m, n) => { const a = m.geometry.attributes.position; for (let i = 0; i <= N; i++) { const f = i / N; if (n === 0) { a.setXYZ(i, s * (w + out), f - .5, BASE - .002); a.setXYZ(N + 1 + i, s * w, f - .5, top - .0005); } else { const y = n === 1 ? -.5 : .5, u = f * w; a.setXYZ(i, s * f * (w + out), y, BASE - .002); a.setXYZ(N + 1 + i, s * u, y, pf(u) - .0005); } } a.needsUpdate = true; uv(m, t * 5.5); m.geometry.computeVertexNormals(); });
    };
    blk(this.blockL, -1, pl, tl); blk(this.blockR, 1, pr, tr); this.blockL.visible = tl > .002; this.blockR.visible = tr > .002; this.dirty = true;
  }
  shapeLeaf(t) {
    const { w } = this.spec, a = this.lf.geometry.attributes.position, z0 = this.pr(0), bend = Math.sin(Math.PI * t) * 1.15, base = Math.PI * t; let x = 0, z = z0; const ds = w / N, e0 = ease(clamp(t / .22)), e1 = ease(clamp((1 - t) / .22));
    for (let i = 0; i <= N; i++) {
      const f = i / N, u = f * w; if (i) { const th = clamp(base + bend * ((f - .5 / N) - .42), 0, Math.PI); x += Math.cos(th) * ds; z += Math.sin(th) * ds; }
      let px = x, pz = z; if (e0 < 1) { px = lerp(u, px, e0); pz = lerp(this.pr(u), pz, e0); } if (e1 < 1) { px = lerp(-u, px, e1); pz = lerp(this.pl(u), pz, e1); }
      pz = Math.max(pz, (px > 0 ? this.pr(Math.min(px, w)) : this.pl(Math.min(-px, w))) + .0015);
      for (let j = 0; j < 2; j++) a.setXYZ(j * (N + 1) + i, px, j - .5, pz);
    }
    a.needsUpdate = true; this.lf.geometry.computeVertexNormals(); this.lb.geometry.setAttribute('normal', this.lf.geometry.attributes.normal); this.dirty = true;
  }
  tex(r) {
    let t = this.texs.get(r.p);
    if (!t || t.image !== r.out) { const o = t; t = new T.CanvasTexture(r.out); t.colorSpace = T.SRGBColorSpace; t.anisotropy = this.r.capabilities.getMaxAnisotropy(); this.texs.set(r.p, t); for (const m of [this.L, this.R, this.lf, this.lb]) if (o && m.material.map === o) m.material.map = t; o?.dispose(); }
    return t;
  }
  changed(r) { const old = this.texs.get(r.p); if (!old) return; const t = this.tex(r); t.needsUpdate = true; this.dirty = true; }
  drop(r) { this.texs.get(r.p)?.dispose(); this.texs.delete(r.p); }
  setMap(mesh, r) { const m = mesh.material, t = this.tex(r); if (!m.map) m.needsUpdate = true; m.map = t; this.dirty = true; }
  spread(k, get) { this.finish(); this.k = k; this.get = get; this.setMap(this.L, get(2 * k)); this.setMap(this.R, get(2 * k + 1)); this.shape(k); }
  // Volta verso lo spread k2; se hand è vero segue il dito.
  flip(k2, hand, done) {
    this.finish(); const k = this.k, dir = k2 > k ? 1 : -1, g = this.get; if (k2 === k) return;
    if (dir > 0) { this.setMap(this.lf, g(2 * k + 1)); this.setMap(this.lb, g(2 * k2)); this.setMap(this.R, g(2 * k2 + 1)); }
    else { this.setMap(this.lb, g(2 * k)); this.setMap(this.lf, g(2 * k2 + 1)); this.setMap(this.L, g(2 * k2)); }
    this.turn = { from: k, to: k2, dir, p: 0, hand, goal: 1, done }; this.leaf.visible = true; this.place();
  }
  place() { const t = this.turn; this.shape(lerp(t.from, t.to, t.p)); this.shapeLeaf(t.dir > 0 ? t.p : 1 - t.p); }
  drag(p) { if (this.turn?.hand) { this.turn.p = clamp(p, 0, .98); this.place(); } }
  release(go) { if (this.turn?.hand) { this.turn.hand = false; this.turn.goal = go ? 1 : 0; } }
  finish() { const t = this.turn; if (!t) return; this.turn = null; this.leaf.visible = false; const k = t.goal ? t.to : t.from; this.k = k; this.setMap(this.L, this.get(2 * k)); this.setMap(this.R, this.get(2 * k + 1)); this.shape(k); t.done?.(k); }
  get single() { return this.cam.aspect < .95 * Math.min(1.1, this.spec.w * 1.45); }
  resize() {
    const e = this.cv.parentElement, W = e.clientWidth, H = e.clientHeight; if (!W || !H) return;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(W, H, false); this.cam.aspect = W / H; this.H = H; this.W = W;
    const tan = Math.tan(this.cam.fov * Math.PI / 360), w = this.spec.w, needH = 1.05 * H / Math.max(200, H - 122), needW = this.single ? w * 1.07 : (2 * w + .13 + this.spec.T * 1.6) * 1.05;
    this.fit = Math.max(needH / (2 * tan), needW / (2 * tan * this.cam.aspect)); this.cam.setViewOffset(W, H, 0, 10, W, H);
    const hw = this.fit * tan * this.cam.aspect, hh = this.fit * tan; this.candle.position.set(Math.max(w + .36 + this.spec.T, hw - .06), hh * .5, 0);
    this.key.position.set(w + .45, 1.1, 1.75); this.key.target.position.set(-.05, -.05, 0); this.key.angle = clamp(.72 + w * .25, .8, 1.25); this.dirty = true;
  }
  pageHeightPx() { return this.H / (2 * Math.tan(this.cam.fov * Math.PI / 360) * this.fit / this.zoom) * Math.min(devicePixelRatio || 1, 2); }
  ndc(x, y) { const b = this.cv.getBoundingClientRect(); return new T.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); }
  pick(x, y) { this.ray.setFromCamera(this.ndc(x, y), this.cam); const h = this.ray.intersectObjects([this.L, this.R])[0]; return h ? { right: h.object === this.R, x: h.uv.x * this.spec.w, y: 1 - h.uv.y } : null; }
  ground(x, y) { this.ray.setFromCamera(this.ndc(x, y), this.cam); return this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -.04), new T.Vector3()); }
  zoomTo(z, x, y) { z = clamp(z, 1, 5); const g = x === undefined ? null : this.ground(x, y); if (z <= 1.02) { this.pan.set(0, 0); z = 1; } else if (g) { const c = this.center(), f = this.zoom / z; this.pan.set(g.x + (this.view.x - g.x) * f - c, g.y + (this.view.y - g.y) * f); } this.zoom = z; this.bound(); }
  center() { return this.single ? this.side * this.spec.w / 2 : 0; }
  bound() { const w = this.spec.w, mx = this.single ? w / 2 : w; this.pan.x = clamp(this.pan.x, -mx, mx); this.pan.y = clamp(this.pan.y, -.5, .5); this.dirty = true; }
  panBy(dx, dy) { const s = 2 * Math.tan(this.cam.fov * Math.PI / 360) * this.fit / this.zoom / this.H; this.pan.x -= dx * s; this.pan.y += dy * s; this.bound(); this.view.x = this.center() + this.pan.x; this.view.y = this.pan.y; }
  tick(now) {
    requestAnimationFrame(t => this.tick(t)); if (!this.active) { this.last = now; return; }
    const dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
    if (this.turn && !this.turn.hand) { const t = this.turn; t.v = this.fast ? 5.5 : Math.min((t.v || .5) + dt * 5, 1.9 * (1.15 - Math.abs(t.p - .5) * .9)); t.p = this.still ? t.goal : clamp(t.p + (t.goal ? 1 : -1) * t.v * dt); if (t.p === t.goal) this.finish(); else this.place(); }
    const v = this.view, q = this.still ? 1 : 1 - Math.exp(-dt * 9), goal = { z: this.zoom, x: this.center() + this.pan.x, y: this.pan.y, a: lerp(this.single ? .16 : .3, 0, clamp((this.zoom - 1) / .6)) };
    for (const n in goal) { const d = goal[n] - v[n]; if (Math.abs(d) > 1e-4) { v[n] += d * q; this.dirty = true; } }
    if (this.mode === 'candela' && !this.still) { const f = 1 + .035 * Math.sin(now / 93) + .03 * Math.sin(now / 41 + 1) + .03 * Math.sin(now / 310); this.key.intensity = LIGHTS.candela.ki * this.bright * f; this.flame.scale.setScalar(.42 * f); if (!this.slow || now - this.slow > 45) { this.slow = now; this.dirty = true; } }
    if (!this.dirty) return; this.dirty = false;
    const d = this.fit / v.z; this.cam.position.set(v.x, v.y - Math.sin(v.a) * d, Math.cos(v.a) * d + .04); this.cam.up.set(0, 1, 0); this.cam.lookAt(v.x, v.y, .04); this.cam.updateMatrixWorld(); this.r.render(this.scene, this.cam);
  }
}
