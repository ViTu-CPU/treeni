// Koko sovelluksen tila yhtenä oliona IndexedDB:ssä (vain tällä laitteella).
const NAME = 'treeni';
const STORE = 'kv';

let dbPromise;
function open() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onerror = t.onabort = () => reject(t.error);
  });
}

export const load = () => tx('readonly', (s) => s.get('state')).then((v) => v ?? null);
export const save = (state) => tx('readwrite', (s) => s.put(structuredClone(state), 'state'));
