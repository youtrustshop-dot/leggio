// Archivio locale: IndexedDB, con ripiego in memoria se il browser lo blocca.
let db = null; export let persistent = true;
const mem = { books: new Map(), files: new Map(), ann: new Map(), kv: new Map() };
export async function openStore() {
  try {
    db = await new Promise((ok, no) => {
      const r = indexedDB.open('leggio', 1);
      r.onupgradeneeded = () => ['books', 'files', 'ann', 'kv'].forEach(s => r.result.createObjectStore(s));
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    navigator.storage?.persist?.().catch(() => {});
  } catch { persistent = false; }
}
const run = (store, mode, f) => new Promise((ok, no) => {
  const t = db.transaction(store, mode), r = f(t.objectStore(store));
  t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error);
});
export const get = (s, k) => db ? run(s, 'readonly', o => o.get(k)) : Promise.resolve(mem[s].get(k));
export const all = s => db ? run(s, 'readonly', o => o.getAll()) : Promise.resolve([...mem[s].values()]);
export const keys = s => db ? run(s, 'readonly', o => o.getAllKeys()) : Promise.resolve([...mem[s].keys()]);
export const put = (s, k, v) => db ? run(s, 'readwrite', o => o.put(v, k)) : Promise.resolve(void mem[s].set(k, v));
export const del = (s, k) => db ? run(s, 'readwrite', o => o.delete(k)) : Promise.resolve(void mem[s].delete(k));
