/* Local cache of photos and reference images (IndexedDB), so a map opens quickly.
 * Supabase Storage is the real copy; this cache can be cleared at any time.
 * If the browser blocks IndexedDB (some private modes), every call quietly does nothing. */
const DB_NAME = 'bubble-map-cache';
let dbp: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (!dbp) dbp = new Promise(res => {
    try {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('assets')) r.result.createObjectStore('assets'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
    } catch { res(null); }
  });
  return dbp;
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void, fallback: T): Promise<T> {
  const db = await open();
  if (!db) return fallback;
  return new Promise<T>(res => {
    try {
      const t = db.transaction('assets', mode), req = fn(t.objectStore('assets'));
      t.oncomplete = () => res(req ? (req.result as T) : fallback);
      t.onerror = t.onabort = () => res(fallback);
    } catch { res(fallback); }
  });
}

export const cacheGet = (id: string) => run<Blob | string | undefined>('readonly', s => s.get(id), undefined);
export const cachePut = (id: string, v: Blob | string) => run<void>('readwrite', s => { s.put(v, id); }, undefined);
export const cacheClear = () => run<void>('readwrite', s => { s.clear(); }, undefined);
