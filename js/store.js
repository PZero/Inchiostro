'use strict';
/* Persistenza: IndexedDB (docs, items, kv) con ripiego in memoria se non disponibile */
const Store = (() => {
  let db = null, mem = null;
  const rq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  function open() {
    return new Promise(res => {
      try {
        const r = indexedDB.open('inchiostro', 1);
        r.onupgradeneeded = () => {
          const d = r.result;
          d.createObjectStore('docs', { keyPath: 'id' });
          d.createObjectStore('items', { keyPath: 'k' }).createIndex('doc', 'doc');
          d.createObjectStore('kv');
        };
        r.onsuccess = () => { db = r.result; res(true); };
        r.onerror = r.onblocked = () => res(false);
      } catch (e) { res(false); }
    });
  }
  async function init() {
    const ok = await Promise.race([open(), new Promise(r => setTimeout(() => r(false), 2500))]);
    if (!ok) { db = null; mem = { docs: new Map(), items: new Map(), kv: new Map() }; }
    return ok;
  }
  function tx(names, mode, fn) {
    return new Promise((res, rej) => {
      const t = db.transaction(names, mode);
      let out;
      t.oncomplete = () => res(out);
      t.onerror = t.onabort = () => rej(t.error);
      Promise.resolve(fn(t)).then(v => { out = v; });
    });
  }
  const clone = v => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

  async function listDocs() {
    if (mem) return [...mem.docs.values()].map(clone);
    return tx(['docs'], 'readonly', t => rq(t.objectStore('docs').getAll()));
  }
  async function getDoc(id) {
    if (mem) return mem.docs.has(id) ? clone(mem.docs.get(id)) : null;
    return tx(['docs'], 'readonly', t => rq(t.objectStore('docs').get(id)));
  }
  async function putDoc(doc) {
    if (mem) { mem.docs.set(doc.id, clone(doc)); return; }
    return tx(['docs'], 'readwrite', t => { t.objectStore('docs').put(doc); });
  }
  async function loadItems(docId) {
    if (mem) return [...mem.items.values()].filter(r => r.doc === docId).map(r => clone(r.it));
    const rows = await tx(['items'], 'readonly', t => rq(t.objectStore('items').index('doc').getAll(docId)));
    return rows.map(r => r.it);
  }
  async function save(docId, items, dels, doc) {
    if (mem) {
      for (const it of items) mem.items.set(docId + '|' + it.id, { doc: docId, it: clone(it) });
      for (const id of dels) mem.items.delete(docId + '|' + id);
      if (doc) mem.docs.set(doc.id, clone(doc));
      return;
    }
    return tx(['items', 'docs'], 'readwrite', t => {
      const s = t.objectStore('items');
      for (const it of items) s.put({ k: docId + '|' + it.id, doc: docId, it });
      for (const id of dels) s.delete(docId + '|' + id);
      if (doc) t.objectStore('docs').put(doc);
    });
  }
  async function deleteDoc(id) {
    if (mem) {
      mem.docs.delete(id);
      for (const [k, r] of mem.items) if (r.doc === id) mem.items.delete(k);
      for (const k of [...mem.kv.keys()]) if (String(k).startsWith('audio|' + id + '|')) mem.kv.delete(k);
      return;
    }
    return tx(['items', 'docs', 'kv'], 'readwrite', t => {
      t.objectStore('docs').delete(id);
      t.objectStore('kv').delete(IDBKeyRange.bound('audio|' + id + '|', 'audio|' + id + '|\uffff')); // e le sue note vocali
      const c = t.objectStore('items').index('doc').openKeyCursor(IDBKeyRange.only(id));
      c.onsuccess = () => { const cur = c.result; if (cur) { t.objectStore('items').delete(cur.primaryKey); cur.continue(); } };
    });
  }
  async function kvGet(k) {
    if (mem) return mem.kv.get(k);
    try { return await tx(['kv'], 'readonly', t => rq(t.objectStore('kv').get(k))); } catch (e) { return undefined; }
  }
  async function kvSet(k, v) {
    if (mem) { mem.kv.set(k, v); return; }
    try { await tx(['kv'], 'readwrite', t => { t.objectStore('kv').put(v, k); }); } catch (e) { /* es. handle non clonabile */ }
  }
  /* note vocali: nel negozio kv con chiave «audio|<foglio>|<id>» (niente modifica dello schema del database).
     Record: { id, doc, at (ms), dur (s), mime, size, blob } — l'audio resta un Blob, letto solo quando si ascolta */
  const aKey = (doc, id) => 'audio|' + doc + '|' + id;
  const aRange = doc => IDBKeyRange.bound('audio|' + doc + '|', 'audio|' + doc + '|\uffff');
  // le trascrizioni stanno accanto, con chiave «audio|<foglio>|<id>|t» (così l'audio non si riscrive)
  const isAudio = v => v && v.blob;
  async function audioList(doc) {
    const all = mem ? [...mem.kv].filter(([k]) => String(k).startsWith('audio|' + doc + '|')).map(([, v]) => v)
      : await tx(['kv'], 'readonly', t => rq(t.objectStore('kv').getAll(aRange(doc))));
    return all.filter(isAudio);
  }
  // tutte le note vocali di tutti i fogli, senza aprire l'audio (per la coda di trascrizione)
  async function audioListAll() {
    const all = mem ? [...mem.kv].filter(([k]) => String(k).startsWith('audio|')).map(([, v]) => v)
      : await tx(['kv'], 'readonly', t => rq(t.objectStore('kv').getAll(IDBKeyRange.bound('audio|', 'audio|\uffff'))));
    return all.filter(isAudio);
  }
  async function audioTextGet(doc, id) { return kvGet(aKey(doc, id) + '|t'); }
  async function audioTextPut(doc, id, v) { return kvSet(aKey(doc, id) + '|t', v); }
  async function audioTexts(doc) {
    const out = new Map();
    const rows = mem ? [...mem.kv].filter(([k]) => String(k).startsWith('audio|' + doc + '|') && String(k).endsWith('|t'))
      : await tx(['kv'], 'readonly', t => new Promise(res => {
        const acc = [], c = t.objectStore('kv').openCursor(aRange(doc));
        c.onsuccess = () => { const cur = c.result; if (!cur) return res(acc); if (String(cur.key).endsWith('|t')) acc.push([cur.key, cur.value]); cur.continue(); };
      }));
    for (const [k, v] of rows) out.set(String(k).split('|')[2], v);
    return out;
  }
  async function audioPut(rec) {
    if (mem) { mem.kv.set(aKey(rec.doc, rec.id), rec); return; }
    return tx(['kv'], 'readwrite', t => { t.objectStore('kv').put(rec, aKey(rec.doc, rec.id)); });
  }
  async function audioDel(doc, id) {
    if (mem) { mem.kv.delete(aKey(doc, id)); mem.kv.delete(aKey(doc, id) + '|t'); return; }
    return tx(['kv'], 'readwrite', t => { t.objectStore('kv').delete(aKey(doc, id)); t.objectStore('kv').delete(aKey(doc, id) + '|t'); });
  }
  return { init, listDocs, audioList, audioListAll, audioPut, audioDel, audioTextGet, audioTextPut, audioTexts, getDoc, putDoc, loadItems, save, deleteDoc, kvGet, kvSet, get persistent() { return !mem; } };
})();
