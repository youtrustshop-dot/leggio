// Backup: uno zip normale (senza compressione) con PDF, registrazioni e un indice leggio.json.
import * as db from './store.js';
import { TOOLS, INKS } from './pages.js';
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
async function crc(blob) { let c = 0xffffffff; const r = blob.stream().getReader(); for (; ;) { const { done, value } = await r.read(); if (done) return (c ^ 0xffffffff) >>> 0; for (let i = 0; i < value.length; i++) c = TABLE[(c ^ value[i]) & 255] ^ (c >>> 8); } }
const pack = f => { const b = new Uint8Array(f.reduce((n, [s]) => n + s, 0)), v = new DataView(b.buffer); let o = 0; for (const [s, x] of f) { s === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += s; } return b; };
async function zip(files, tick) {
  const parts = [], dir = []; let at = 0; const d = new Date(), day = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), hour = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  for (const [i, { name, blob }] of files.entries()) {
    tick?.(i, files.length); const n = new TextEncoder().encode(name), c = await crc(blob), mid = [[2, 20], [2, 0x800], [2, 0], [2, hour], [2, day], [4, c], [4, blob.size], [4, blob.size], [2, n.length], [2, 0]];
    parts.push(pack([[4, 0x04034b50], ...mid]), n, blob); dir.push(pack([[4, 0x02014b50], [2, 20], ...mid, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n); at += 30 + n.length + blob.size;
    if (at > 4e9) throw Error('troppo grande');
  }
  const size = dir.reduce((s, b) => s + b.length, 0); return new Blob([...parts, ...dir, pack([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]])], { type: 'application/zip' });
}
async function unzip(file) {
  const tail = file.slice(Math.max(0, file.size - 65557)), t = new DataView(await tail.arrayBuffer()); let e = t.byteLength - 22; while (e >= 0 && t.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('non è uno zip');
  const n = t.getUint16(e + 10, true), at = t.getUint32(e + 16, true), b = await file.slice(at, at + t.getUint32(e + 12, true)).arrayBuffer(), v = new DataView(b), out = new Map(); let o = 0;
  for (let i = 0; i < n; i++) { const nl = v.getUint16(o + 28, true); out.set(new TextDecoder().decode(new Uint8Array(b, o + 46, nl)), { how: v.getUint16(o + 10, true), crc: v.getUint32(o + 16, true), size: v.getUint32(o + 20, true), at: v.getUint32(o + 42, true) }); o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true); }
  const read = async (name, type = '') => {
    const f = out.get(name); if (!f) throw Error('manca ' + name); const h = new DataView(await file.slice(f.at, f.at + 30).arrayBuffer()), s = f.at + 30 + h.getUint16(26, true) + h.getUint16(28, true); let r = file.slice(s, s + f.size, type);
    if (f.how === 8) r = new Blob([await new Response(r.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()], { type }); else if (f.how) throw Error('compressione sconosciuta');
    if (await crc(r) !== f.crc) throw Error('danneggiato: ' + name); return r;
  };
  return { names: [...out.keys()], read };
}
const noted = (ann, marks) => [...Object.values(ann).flat(), ...marks].flatMap(o => o.v || []);
export async function exportAll(look, tick) {
  const files = [], books = [], names = new Set(); let voices = 0;
  for (const b of await db.all('books')) {
    const pdf = await db.get('files', b.id); if (!pdf) continue; const ann = await db.get('ann', b.id) || {}, marks = b.marks.map(m => typeof m === 'number' ? { p: m } : m);
    const base = b.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '') || 'libro'; let name = base, i = 2; while (names.has(name.toLowerCase())) name = `${base} (${i++})`; names.add(name.toLowerCase());
    const file = `libri/${name}.pdf`, audio = []; files.push({ name: file, blob: pdf });
    for (const v of noted(ann, marks)) { const a = await db.get('files', v.id); if (!a) continue; const f = `registrazioni/${name}/${v.id.split(':').pop()}.${/mp4/.test(a.type) ? 'm4a' : /ogg/.test(a.type) ? 'ogg' : 'webm'}`; audio.push({ id: v.id, file: f, type: a.type }); files.push({ name: f, blob: a }); voices++; }
    books.push({ ...b, marks, ann, file, audio });
  }
  files.unshift({ name: 'leggio.json', blob: new Blob([JSON.stringify({ app: 'leggio', v: 1, at: new Date().toISOString(), look, books })], { type: 'application/json' }) });
  return { blob: await zip(files, tick), books: books.length, voices };
}
// Il file può arrivare da chiunque: si tiene solo ciò che ha la forma attesa.
const num = (x, a, b, d) => Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d, str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
const extras = o => { const x = {}; if (str(o.note, 9)) x.note = str(o.note, 20000); const v = (Array.isArray(o.v) ? o.v : []).filter(v => v && /^voce:[\w-]+:\w+$/.test(v.id)).map(v => ({ id: v.id, d: num(v.d, 0, 86400, 1), at: num(v.at, 0, 1e15, 0) })); if (v.length) x.v = v; return x; };
function clean(b) {
  if (!b || !/^[\w-]{1,80}$/.test(b.id) || typeof b.file !== 'string') return null; const pages = Math.round(num(b.pages, 1, 1e5, 1)), page = p => Number.isInteger(+p) && +p >= 1 && +p <= pages, ann = {};
  for (const [p, l] of Object.entries(b.ann || {})) if (page(p) && Array.isArray(l)) ann[p] = l.filter(s => s && Object.hasOwn(TOOLS, s.t) && (s.t === 'text' ? nums([s.x, s.y, s.w, s.s], 4) && str(s.txt, 9) : Array.isArray(s.r) ? s.r.length && s.r.every(r => nums(r, 4)) : Array.isArray(s.p) && s.p.length && s.p.every(q => nums(q, 2)))).map(s => ({ t: s.t, ...(s.t === 'text' ? { id: num(s.id, 0, 1e15, 0), at: num(s.at, 0, 1e15, 0), x: num(s.x, 0, 3, 0), y: num(s.y, 0, 1, 0), w: num(s.w, .05, 3, .3), s: num(s.s, .008, .1, .022), c: Object.hasOwn(INKS, s.c) ? s.c : 'blu', bg: !!s.bg, txt: str(s.txt, 20000) } : s.r ? { r: s.r, q: str(s.q, 20000) } : { p: s.p }), ...extras(s) }));
  return { file: b.file, audio: (Array.isArray(b.audio) ? b.audio : []).filter(a => a && typeof a.id === 'string' && typeof a.file === 'string'), ann, book: { id: b.id, title: str(b.title, 500) || 'Senza titolo', author: str(b.author, 500), pages, aspect: num(b.aspect, .1, 10, .7), cover: /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(b.cover) ? b.cover : '', color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '#7a2f2a', at: num(b.at, 0, 1e15, Date.now()), page: Math.round(num(b.page, 1, pages, 1)), marks: (Array.isArray(b.marks) ? b.marks : []).filter(m => m && page(m.p)).map(m => ({ p: +m.p, ...extras(m) })) } };
}
// Unisce due oggetti annotabili senza perdere nulla di nessuno dei due.
function join(a, b) { if (b.note && b.note !== a.note && !a.note?.includes(b.note)) a.note = a.note ? a.note + '\n' + b.note : b.note; for (const v of b.v || []) if (!a.v?.some(q => q.id === v.id)) (a.v ??= []).push(v); }
export async function importAll(file, tick) {
  const z = await unzip(file), idx = z.names.find(n => /(^|\/)leggio\.json$/.test(n)); if (!idx) throw Error('non è un backup'); const root = idx.slice(0, -11), j = JSON.parse(await (await z.read(idx)).text()); if (j.app !== 'leggio' || !Array.isArray(j.books)) throw Error('non è un backup');
  const mine = await db.all('books'), res = { added: 0, merged: 0, voices: 0, bad: [], look: j.look && typeof j.look === 'object' ? j.look : {} };
  for (const [i, raw] of j.books.entries()) {
    tick?.(i, j.books.length); const c = clean(raw); if (!c) { res.bad.push(str(raw?.title, 80) || 'un libro'); continue; }
    try {
      const pdf = await z.read(root + c.file, 'application/pdf'); let old = mine.find(b => b.id === c.book.id);
      if (!old) for (const b of mine) if (b.pages === c.book.pages && (await db.get('files', b.id))?.size === pdf.size && await crc(await db.get('files', b.id)) === await crc(pdf)) { old = b; break; }
      const id = old?.id || c.book.id, own = new Set(); // le registrazioni prendono l'id del libro di arrivo
      for (const v of noted(c.ann, c.book.marks)) { const from = v.id, to = `voce:${id}:${from.split(':')[2]}`, a = c.audio.find(a => a.id === from); v.id = to; if (await db.get('files', to)) own.add(to); else if (a) { await db.put('files', to, await z.read(root + a.file, /^audio\/[\w.+-]+(;\s*codecs=[\w.,+-]+)?$/.test(a.type) ? a.type : 'audio/webm')); own.add(to); res.voices++; } }
      for (const o of [...Object.values(c.ann).flat(), ...c.book.marks]) if (o.v) { o.v = o.v.filter(v => own.has(v.id)); if (!o.v.length) delete o.v; }
      if (!old) { await db.put('files', id, pdf); await db.put('ann', id, c.ann); await db.put('books', id, c.book); mine.push(c.book); res.added++; continue; }
      const ann = await db.get('ann', id) || {}, key = s => JSON.stringify([s.t, s.id || s.r || s.p]); old.marks = old.marks.map(m => typeof m === 'number' ? { p: m } : m);
      for (const p in c.ann) { const l = ann[p] ??= [], seen = new Map(l.map(s => [key(s), s])); for (const s of c.ann[p]) { const e = seen.get(key(s)); if (!e) { l.push(s); continue; } if (s.t === 'text' && s.at > e.at) for (const k of ['at', 'x', 'y', 'w', 's', 'c', 'bg', 'txt']) e[k] = s[k]; join(e, s); } }
      for (const m of c.book.marks) { const e = old.marks.find(q => q.p === m.p); e ? join(e, m) : old.marks.push(m); } old.marks.sort((a, b) => a.p - b.p);
      await db.put('ann', id, ann); await db.put('books', id, old); res.merged++;
    } catch (e) { if (e?.name === 'QuotaExceededError') throw e; console.warn(e.message); res.bad.push(c.book.title); }
  }
  return res;
}
