'use strict';
/* Core: stato, indice spaziale, storia, input ibrido (penna/dita/mouse), strumenti, rendering */
const A = (() => {
  const $ = s => document.querySelector(s);
  const stage = $('#stage'), cInk = $('#cInk'), cLive = $('#cLive'), cUI = $('#cUI'), mini = $('#mini');
  const ink = cInk.getContext('2d'), ui = cUI.getContext('2d'), mctx = mini.getContext('2d');
  const live = cLive.getContext('2d', { desynchronized: true }) || cLive.getContext('2d');
  const ACCENT = '#2f5bea';
  const now = () => performance.now();
  let W = innerWidth, H = innerHeight, DPR = 1;

  const DEF = {
    curve: 'linear', minW: 0.45, stab: 25, palmMs: 150, oneFinger: 'pan', fingerDraw: false, tapGestures: true,
    barrel: 'eraser', wheel: 'zoom', adaptive: true, dictEngine: 'auto', dictModel: 'auto', dictThreads: '2', voiceAuto: true, shapes: true, holdMs: 400, dock: 'left', mini: true, collapsed: false, tick: true
  };
  const S = {
    doc: null, byId: new Map(), grid: new Map(), glv: [], frames: [], view: { x: 0, y: 0, z: 1 },
    sel: new Set(), selFrame: null, tool: 'pen', act: null, prev: null, labels: [], textEd: null,
    opts: {
      pen: { color: '#1c1d21', size: 4 }, marker: { color: '#2b59c3', size: 9 }, hl: { color: '#ffe14d', size: 20, straight: false },
      eraser: { mode: 'stroke', size: 18 }, lasso: {}, fill: { color: '#7fc8ff', gap: 5 }, text: { color: '#1c1d21', size: 24 }, frame: {}
    },
    favs: [
      { tool: 'pen', color: '#1c1d21', size: 4 }, { tool: 'pen', color: '#2b59c3', size: 4 }, { tool: 'pen', color: '#d03b30', size: 4 },
      { tool: 'marker', color: '#1f8a4c', size: 9 }, { tool: 'hl', color: '#ffe14d', size: 20 }
    ],
    undo: [], redo: [], dirty: new Set(), dels: new Set(), zc: 1, clip: null, clipN: 0,
    set: { ...DEF }, boundsC: null, thumbDirty: false
  };
  const CELL = 512;

  /* ---------- tema ---------- */
  function darkUI() {
    const t = document.documentElement.dataset.theme;
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return matchMedia('(prefers-color-scheme: dark)').matches;
  }
  const paperDark = () => S.doc && R.paperKey(S.doc, darkUI()) === 'dark';

  /* ---------- coordinate ---------- */
  const toW = (sx, sy) => [(sx - S.view.x) / S.view.z, (sy - S.view.y) / S.view.z];
  const toS = (wx, wy) => [wx * S.view.z + S.view.x, wy * S.view.z + S.view.y];

  /* ---------- indice spaziale a griglia, a più livelli ----------
     Ogni elemento sta nel livello le cui celle (CELL·8^l) sono grandi almeno quanto lui, quindi
     occupa al massimo 2×2 celle a qualunque scala: con lo zoom adattivo i tratti scritti molto
     lontano sono enormi in coordinate del foglio e in una griglia unica coprirebbero migliaia di celle. */
  const LVMAX = 14;
  function gLevel(b) {
    const s = Math.max(b.x1 - b.x0, b.y1 - b.y0);
    let l = 0, c = CELL;
    while (s > c && l < LVMAX) { c *= 8; l++; }
    return l;
  }
  function cells(b, fn) {
    const l = gLevel(b), c = CELL * 8 ** l;
    const x0 = Math.floor(b.x0 / c), x1 = Math.floor(b.x1 / c), y0 = Math.floor(b.y0 / c), y1 = Math.floor(b.y1 / c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) fn(l + ':' + x + ',' + y);
    return l;
  }
  const gridAdd = it => { const l = cells(it.bb, k => { let s = S.grid.get(k); if (!s) S.grid.set(k, s = new Set()); s.add(it.id); }); S.glv[l] = (S.glv[l] || 0) + 1; };
  const gridDel = it => { const l = cells(it.bb, k => { const s = S.grid.get(k); if (s) { s.delete(it.id); if (!s.size) S.grid.delete(k); } }); S.glv[l]--; };
  function query(x0, y0, x1, y1) {
    const ids = new Set(), out = [], rng = [];
    let n = 0;
    for (let l = 0; l <= LVMAX; l++) {
      if (!S.glv[l]) continue;
      const c = CELL * 8 ** l, r = [l, Math.floor(x0 / c), Math.floor(y0 / c), Math.floor(x1 / c), Math.floor(y1 / c)];
      n += (r[3] - r[1] + 1) * (r[4] - r[2] + 1); rng.push(r);
    }
    if (n > S.grid.size * 2) {
      for (const it of S.byId.values()) if (it.bb.x1 >= x0 && it.bb.x0 <= x1 && it.bb.y1 >= y0 && it.bb.y0 <= y1) out.push(it);
      return out.sort((a, b) => a.z - b.z);
    }
    for (const [l, cx0, cy0, cx1, cy1] of rng) for (let x = cx0; x <= cx1; x++) for (let y = cy0; y <= cy1; y++) {
      const s = S.grid.get(l + ':' + x + ',' + y);
      if (s) for (const id of s) ids.add(id);
    }
    for (const id of ids) {
      const it = S.byId.get(id);
      if (it && it.bb.x1 >= x0 && it.bb.x0 <= x1 && it.bb.y1 >= y0 && it.bb.y0 <= y1) out.push(it);
    }
    return out.sort((a, b) => a.z - b.z);
  }
  function visible() {
    const [x0, y0] = toW(0, 0), [x1, y1] = toW(W, H);
    return query(x0, y0, x1, y1);
  }

  /* ---------- modifiche e storia ---------- */
  function applyItem(id, obj) {
    const old = S.byId.get(id);
    if (old) { gridDel(old); tcInval(old.bb); }
    if (obj) {
      if (!old && obj.z >= S.zc - 1 && (obj.type === 'text' || (obj.type === 'stroke' && obj.tool !== 'hl'))) tcAppend(obj);
      else tcInval(obj.bb);
    }
    if (obj) { S.byId.set(id, obj); gridAdd(obj); S.dels.delete(id); S.dirty.add(id); if (obj.z >= S.zc) S.zc = obj.z + 1; }
    else { S.byId.delete(id); S.dirty.delete(id); S.dels.add(id); S.sel.delete(id); }
    S.boundsC = null;
  }
  const cloneFrames = () => S.frames.map(f => ({ ...f }));
  function setFrames(arr) { S.frames = arr.map(f => ({ ...f })); if (!S.frames.some(f => f.id === S.selFrame)) S.selFrame = null; }
  function commit(ch, fb) {
    if (!ch.length && !fb) return;
    S.undo.push({ ch, fb, fa: fb ? cloneFrames() : null });
    if (S.undo.length > 400) S.undo.shift();
    S.redo.length = 0;
    touched();
  }
  function edit(list, fb) {
    const ch = list.map(c => ({ id: c.id, b: S.byId.get(c.id) || null, a: c.a }));
    ch.forEach(c => applyItem(c.id, c.a));
    commit(ch, fb);
  }
  function frameEdit(fn) { const fb = cloneFrames(); fn(); commit([], fb); }
  function undo() {
    const e = S.undo.pop(); if (!e) return;
    for (let i = e.ch.length - 1; i >= 0; i--) applyItem(e.ch[i].id, e.ch[i].b);
    if (e.fb) setFrames(e.fb);
    S.redo.push(e); S.sel.clear(); touched();
  }
  function redo() {
    const e = S.redo.pop(); if (!e) return;
    for (const c of e.ch) applyItem(c.id, c.a);
    if (e.fa) setFrames(e.fa);
    S.undo.push(e); S.sel.clear(); touched();
  }
  function liveSet(acc, id, a) {
    if (!acc.has(id)) acc.set(id, { id, b: S.byId.get(id) || null });
    acc.get(id).a = a;
    applyItem(id, a);
  }
  function liveCommit(acc) { const ch = [...acc.values()].filter(c => c.b || c.a); if (ch.length) commit(ch); }
  const nextZ = () => S.zc++;
  function finish(it) { it.bb = G.itemBox(it); return it; }

  /* ---------- salvataggio ---------- */
  let saveT = 0, viewT = 0;
  function touched() { S.thumbDirty = true; A.onState(); need(7); scheduleSave(); }
  function scheduleSave() { clearTimeout(saveT); A.onSave('pending'); saveT = setTimeout(saveNow, 450); }
  function docRecord() { return { ...S.doc, frames: S.frames, view: { ...S.view }, updated: Date.now() }; }
  async function saveNow() {
    clearTimeout(saveT);
    if (!S.doc) return;
    const items = [...S.dirty].map(id => S.byId.get(id)).filter(Boolean), dels = [...S.dels];
    S.dirty.clear(); S.dels.clear();
    const rec = docRecord(); S.doc.updated = rec.updated;
    try { await Store.save(S.doc.id, items, dels, rec); A.onSave('ok'); }
    catch (e) { items.forEach(i => S.dirty.add(i.id)); dels.forEach(d => S.dels.add(d)); A.onSave('err'); console.error(e); }
  }
  function viewChanged() { clearTimeout(viewT); viewT = setTimeout(() => { if (S.doc) Store.putDoc(docRecord()).catch(() => {}); }, 1200); }
  async function flush() {
    if (!S.doc) return;
    if (S.thumbDirty || (S.doc.thumb === undefined || S.doc.thumb === null) && S.byId.size) { try { S.doc.thumb = makeThumb(); } catch (e) { } S.thumbDirty = false; }
    await saveNow();
  }
  function makeThumb() {
    const b = contentBounds();
    if (!b) return null;
    const pad = 40, r = { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad };
    const sc = Math.min(360 / (r.x1 - r.x0), 220 / (r.y1 - r.y0), 1);
    return R.renderRegion(r, sc, S.doc, [...S.byId.values()], S.frames, { darkUI: false, pattern: false }).toDataURL('image/jpeg', 0.72);
  }

  /* ---------- documenti ---------- */
  function newDocObj(title, folder) {
    const t = Date.now();
    return { id: G.uid(), title: title || 'Senza titolo', folder: folder || '', tags: [], created: t, updated: t, paper: 'auto', pattern: 'dots', spacing: 32, frames: [], view: null, thumb: null };
  }
  function setDoc(doc, items) {
    tcReset(); S.doc = doc; S.byId.clear(); S.grid.clear(); S.glv = []; S.dirty.clear(); S.dels.clear();
    S.zc = 1;
    for (const it of items) { if (!it.bb) finish(it); S.byId.set(it.id, it); gridAdd(it); if (it.z >= S.zc) S.zc = it.z + 1; }
    S.frames = (doc.frames || []).map(f => ({ ...f }));
    S.view = doc.view && isFinite(doc.view.z) ? { ...doc.view } : { x: W / 2, y: H / 2, z: 1 };
    S.undo = []; S.redo = []; S.sel.clear(); S.selFrame = null; S.boundsC = null; S.thumbDirty = false;
    A.onDoc(); A.onState(); need(15);
    if (!doc.view) setTimeout(() => fitContent(false), 0);
  }
  async function openDoc(id) {
    await flush();
    const doc = await Store.getDoc(id);
    if (!doc) return false;
    const items = await Store.loadItems(id);
    setDoc(doc, items);
    Store.kvSet('last', id);
    return true;
  }
  async function createDoc(title, folder, items = [], extra = {}) {
    await flush();
    const doc = { ...newDocObj(title, folder), ...extra };
    await Store.save(doc.id, items, [], doc);
    setDoc(doc, items.map(i => ({ ...i })));
    Store.kvSet('last', doc.id);
    return doc;
  }

  /* ---------- vista ---------- */
  let anim = 0;
  // scala del documento: con lo zoom adattivo, il livello a cui si scrive diventa il nuovo 100%
  const U = () => (S.doc && S.doc.unit) || 1;
  // il massimo non scende mai sotto 100× la scala base: con lo zoom adattivo la scala attuale può
  // essere molto più grossa di quella a cui erano stati scritti appunti più vecchi, che devono restare leggibili
  // il minimo permette sempre di vedere tutta la nota (con un margine): scrivendo molto ingranditi la scala
  // adattiva sposta il 100% verso il basso e lo 0,5% di quella scala non bastava più a vedere l'insieme
  function clampZ(z) {
    let lo = 0.005 / U();
    const b = contentBounds();
    if (b) lo = Math.min(lo, 0.25 * Math.min(W / ((b.x1 - b.x0) || 1), H / ((b.y1 - b.y0) || 1)));
    return G.clamp(z, lo, 100 / Math.min(U(), 1));
  }
  function adaptScale() {
    if (!S.set.adaptive || !S.doc) return;
    const d = S.view.z * U();
    if (d >= 0.5 && d <= 2) return;
    S.doc.unit = 1 / S.view.z;
    Store.putDoc(docRecord()).catch(() => { });
    need(15); A.toast('Scala adattata: ora scrivi al 100%');
  }
  function zoomAt(sx, sy, f) {
    const v = S.view, nz = clampZ(v.z * f);
    v.x = sx - (sx - v.x) * nz / v.z; v.y = sy - (sy - v.y) * nz / v.z; v.z = nz;
    viewMoved();
  }
  function pan(dx, dy) { S.view.x += dx; S.view.y += dy; viewMoved(); }
  function viewMoved() { cancelAnimationFrame(anim); anim = 0; need(24); viewChanged(); }
  function animateTo(t, ms = 380) {
    cancelAnimationFrame(anim);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 0;
    const f = { ...S.view }, t0 = now();
    const [fcx, fcy] = [(W / 2 - f.x) / f.z, (H / 2 - f.y) / f.z], [tcx, tcy] = [(W / 2 - t.x) / t.z, (H / 2 - t.y) / t.z];
    const step = () => {
      let k = ms ? Math.min(1, (now() - t0) / ms) : 1;
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const z = Math.exp(Math.log(f.z) + (Math.log(t.z) - Math.log(f.z)) * e);
      const cx = fcx + (tcx - fcx) * e, cy = fcy + (tcy - fcy) * e;
      S.view = { x: W / 2 - cx * z, y: H / 2 - cy * z, z };
      need(k < 1 ? 24 : 7);
      if (k < 1) anim = requestAnimationFrame(step); else { anim = 0; viewChanged(); }
    };
    anim = requestAnimationFrame(step);
  }
  function fitRect(r, animate = true, pad = 56) {
    const top = 64, bw = r.x1 - r.x0 || 1, bh = r.y1 - r.y0 || 1;
    const z = clampZ(Math.min((W - pad * 2) / bw, (H - top - pad * 2) / bh, 4 / U()));
    const t = { z, x: W / 2 - (r.x0 + bw / 2) * z, y: (H + top) / 2 - (r.y0 + bh / 2) * z };
    animate ? animateTo(t) : (S.view = t, need(7), viewChanged());
  }
  function contentBounds() {
    if (S.boundsC !== null && S.boundsC !== undefined) return S.boundsC || null;
    const bs = [...S.byId.values()].map(i => i.bb).concat(S.frames.map(f => ({ x0: f.x, y0: f.y - 30, x1: f.x + f.w, y1: f.y + f.h })));
    S.boundsC = G.union(bs) || false;
    return S.boundsC || null;
  }
  function fitContent(animate = true) {
    const b = S.sel.size ? selBox() : contentBounds();
    if (!b) { const t = { x: W / 2, y: H / 2, z: 1 }; animate ? animateTo(t) : (S.view = t, need(7)); return; }
    fitRect(b, animate);
  }
  function setZoom(z) {
    const v = S.view, nz = clampZ(z), sx = W / 2, sy = H / 2;
    animateTo({ z: nz, x: sx - (sx - v.x) * nz / v.z, y: sy - (sy - v.y) * nz / v.z }, 220);
  }

  /* ---------- rendering ---------- */
  let raf = 0, needF = 0, miniT = 0;
  function need(f) { needF |= f; if (!raf) raf = requestAnimationFrame(frame); }
  /* Durante pan e zoom non si ridipinge nulla: i canvas già disegnati vengono spostati e scalati
     con una trasformazione CSS (lavoro della scheda grafica, quasi gratis). Il ridisegno vero avviene
     quando il gesto si ferma o quando resterebbe scoperta troppa parte dello schermo. */
  const cvs = [cInk, cLive, cUI], rv = [null, null, null];
  let settleT = 0;
  function cssView(i) {
    const r = rv[i], v = S.view, c = cvs[i];
    if (!r || (r.x === v.x && r.y === v.y && r.z === v.z)) { if (c.style.transform) c.style.transform = ''; return; }
    const s = v.z / r.z;
    c.style.transform = `translate(${v.x - r.x * s}px,${v.y - r.y * s}px) scale(${s})`;
  }
  function cssOk() {
    const r = rv[0], v = S.view;
    if (!r) return false;
    const s = v.z / r.z; if (s < 0.6 || s > 1.7) return false;
    const tx = v.x - r.x * s, ty = v.y - r.y * s;
    const ix = Math.max(0, Math.min(W, tx + W * s) - Math.max(0, tx)), iy = Math.max(0, Math.min(H, ty + H * s) - Math.max(0, ty));
    return ix * iy > W * H * 0.8; // al massimo un quinto di schermo scoperto
  }
  function frame() {
    raf = 0; let f = needF; needF = 0;
    if (!S.doc) return;
    if (f & 16) {
      if (!(f & 1) && cssOk()) { clearTimeout(settleT); settleT = setTimeout(() => need(7), 140); }
      else f |= 7;
    }
    if (f & 1) { drawInk(); rv[0] = { ...S.view }; }
    if (f & 2) { drawLive(); rv[1] = { ...S.view }; }
    if (f & 4) { drawUI(); rv[2] = { ...S.view }; }
    for (let i = 0; i < 3; i++) cssView(i);
    if (f & 21) A.onView();
    if ((f & 8 || f & 1) && S.set.mini) { clearTimeout(miniT); miniT = setTimeout(drawMini, 60); }
  }
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 3); W = innerWidth; H = innerHeight;
    for (const c of [cInk, cLive, cUI]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
    need(15);
  }
  function worldT(ctx) { const v = S.view; ctx.setTransform(DPR * v.z, 0, 0, DPR * v.z, DPR * v.x, DPR * v.y); }
  /* ---------- cache a tessere dell'inchiostro ----------
     Il contenuto viene disegnato in tessere bitmap da TS×TS pixel fisici, allineate al mondo per un
     dato livello di zoom. Pan = solo copia delle tessere; una modifica ridisegna solo le tessere
     che tocca; durante lo zoom si scalano le tessere esistenti e si ridisegna a gesto finito. */
  const TS = 256, TMAX = 240;
  let TC = null, TOLD = null, tWork = 0, tcKey = '', lastZ = 0, zT = 0, zTimer = 0, tUse = 0;
  const tPool = [];
  function tcLevel(z) { return { z, k: z * DPR, tiles: new Map(), skip: null }; }
  function tcReset() { if (TC) tcFree(TC); if (TOLD) tcFree(TOLD); TC = TOLD = null; }
  function tcFree(L) { for (const t of L.tiles.values()) if (t.cv) tPool.push(t.cv); L.tiles.clear(); }
  function tileRange(L, bb, pad = 0) {
    const k = L.k / TS;
    return [Math.floor((bb.x0 - pad) * k), Math.floor((bb.y0 - pad) * k), Math.floor((bb.x1 + pad) * k), Math.floor((bb.y1 + pad) * k)];
  }
  function tcInval(bb) {
    if (!bb) return;
    if (TOLD) { tcFree(TOLD); TOLD = null; } // il livello di riserva non va più bene
    for (const L of [TC]) {
      if (!L) continue;
      const [i0, j0, i1, j1] = tileRange(L, bb, 2 / L.k);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > L.tiles.size) { for (const [key, t] of L.tiles) { const [i, j] = key.split(',').map(Number); if (i >= i0 && i <= i1 && j >= j0 && j <= j1) t.dirty = true; } }
      else for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const t = L.tiles.get(i + ',' + j); if (t) t.dirty = true; }
    }
  }
  // un elemento nuovo in cima: lo si aggiunge alle tessere già pronte, senza ridisegnarle
  function tcAppend(it) {
    const L = TC; if (!L) return;
    const [i0, j0, i1, j1] = tileRange(L, it.bb, 2 / L.k), pd = paperDark();
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 64) { tcInval(it.bb); return; }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const t = L.tiles.get(i + ',' + j);
      if (!t || t.dirty) continue;
      if (!t.cv) t.cv = tCanvas();
      if (TOLD) { tcFree(TOLD); TOLD = null; }
      const c = t.cv.getContext('2d');
      c.setTransform(L.k, 0, 0, L.k, -i * TS, -j * TS);
      R.drawItem(c, it, { dark: pd, z: L.z });
    }
  }
  function tCanvas() {
    const c = tPool.pop() || document.createElement('canvas');
    c.width = TS; c.height = TS; // azzera anche il contenuto
    return c;
  }
  function renderTile(L, i, j, t, list) {
    t.dirty = false;
    if (!list.length) { if (t.cv) { tPool.push(t.cv); t.cv = null; } return; }
    if (t.cv) { const c = t.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, TS, TS); }
    else t.cv = tCanvas();
    const c = t.cv.getContext('2d');
    c.setTransform(L.k, 0, 0, L.k, -i * TS, -j * TS);
    R.drawItems(c, list, { dark: paperDark(), z: L.z });
    for (const it of list) tWork += it.pts ? it.pts.length / 3 : it.type === "image" ? 12000 : 50;
  }
  // una sola ricerca nell'indice per tutte le tessere da disegnare, poi ogni elemento va nelle sue
  function buckets(todo) {
    const L = TC, bk = new Map(), at = new Map();
    let i0 = Infinity, j0 = Infinity, i1 = -Infinity, j1 = -Infinity;
    for (const [i, j, t] of todo) { bk.set(t, []); at.set(i + ',' + j, t); i0 = Math.min(i0, i); j0 = Math.min(j0, j); i1 = Math.max(i1, i); j1 = Math.max(j1, j); }
    const skip = S.prev && S.prev.ids && S.prev.ids.size ? S.prev.ids : null;
    for (const it of query(i0 * TS / L.k, j0 * TS / L.k, (i1 + 1) * TS / L.k, (j1 + 1) * TS / L.k)) {
      if (skip && skip.has(it.id)) continue;
      let [a0, b0, a1, b1] = tileRange(L, it.bb, 1 / L.k);
      a0 = Math.max(a0, i0); b0 = Math.max(b0, j0); a1 = Math.min(a1, i1); b1 = Math.min(b1, j1);
      if ((a1 - a0 + 1) * (b1 - b0 + 1) > todo.length) {
        for (const [i, j, t] of todo) if (i >= a0 && i <= a1 && j >= b0 && j <= b1) bk.get(t).push(it);
      } else for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) { const t = at.get(i + ',' + j); if (t) bk.get(t).push(it); }
    }
    return bk;
  }
  function visRange(L) {
    const v = S.view, k = L.k / TS;
    const [x0, y0] = toW(0, 0), [x1, y1] = toW(W, H);
    return [Math.floor(x0 * k), Math.floor(y0 * k), Math.floor(x1 * k), Math.floor(y1 * k)];
  }
  // disegna un livello (anche di altro zoom, scalato) sul canvas dell'inchiostro
  function blitLevel(L, clip) {
    const v = S.view, sc = v.z / L.z, [i0, j0, i1, j1] = visRange(L);
    const ox = v.x * DPR, oy = v.y * DPR, sz = TS * sc;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const t = L.tiles.get(i + ',' + j);
      if (!t || !t.cv) continue;
      const x = i * sz + ox, y = j * sz + oy;
      if (clip && !clip(x, y, sz)) continue;
      if (sc === 1) ink.drawImage(t.cv, Math.round(x), Math.round(y));
      else ink.drawImage(t.cv, x, y, sz, sz);
    }
  }
  function drawInk() {
    const dk = darkUI(), pd = paperDark(), v = S.view, t0 = now();
    ink.setTransform(DPR, 0, 0, DPR, 0, 0);
    R.drawPaper(ink, v, W, H, S.doc, dk, S.frames);
    const bg = R.PAPER[R.paperKey(S.doc, dk)]; if (stage.style.background !== bg) stage.style.background = bg;
    ink.setTransform(1, 0, 0, 1, 0, 0);
    const key = S.doc.id + '|' + pd + '|' + DPR;
    if (key !== tcKey) { tcReset(); tcKey = key; }
    if (v.z !== lastZ) { lastZ = v.z; zT = t0; }
    // selezione in movimento: gli elementi spostati spariscono dalle tessere
    const skip = S.prev && S.prev.ids && S.prev.ids.size ? S.prev.ids : null;
    if (TC && TC.skip !== skip) {
      for (const st of [TC.skip, skip]) if (st) tcInval(G.union([...st].map(id => S.byId.get(id)).filter(Boolean).map(i => i.bb)));
      if (TOLD) tcFree(TOLD), TOLD = null;
      TC.skip = skip;
    }
    if (!TC || TC.z !== v.z) {
      const r = TC ? v.z / TC.z : 0;
      if (TOLD) tcFree(TOLD);
      TOLD = TC; TC = tcLevel(v.z); TC.skip = skip;
    }
    // tessere visibili: quelle pronte si copiano, le altre si disegnano entro un budget di tempo
    const [i0, j0, i1, j1] = visRange(TC), todo = [], use = ++tUse;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = i + ',' + j;
      let t = TC.tiles.get(k);
      if (!t) { t = { cv: null, dirty: true }; TC.tiles.set(k, t); }
      t.u = use;
      if (t.dirty) todo.push([i, j, t]);
    }
    const ci = (i0 + i1) / 2, cj = (j0 + j1) / 2;
    todo.sort((a, b) => Math.hypot(a[0] - ci, a[1] - cj) - Math.hypot(b[0] - ci, b[1] - cj));
    // budget di tempo per frame: le tessere in attesa mostrano il contenuto precedente (o il
    // livello di zoom precedente) e si completano nei frame successivi
    // (il tempo misurato non include la rasterizzazione, che è differita: si conta anche il lavoro)
    let left = 0; tWork = 0;
    const bk = todo.length ? buckets(todo) : null;
    for (const [i, j, t] of todo) { if ((now() - t0 < 10 && tWork < 45000) || t === todo[0][2]) renderTile(TC, i, j, t, bk.get(t)); else left++; }
    if (left && TOLD) {
      // dove le nuove tessere non sono pronte si vede il livello precedente scalato
      const sz = TS, ox = v.x * DPR, oy = v.y * DPR;
      ink.save(); ink.beginPath();
      for (const [i, j, t] of todo) if (t.dirty && !t.cv) ink.rect(i * sz + ox, j * sz + oy, sz, sz);
      ink.clip(); blitLevel(TOLD); ink.restore();
    }
    blitLevel(TC);
    if (left) need(1);
    else if (TOLD && !todo.length) { tcFree(TOLD); TOLD = null; }
    // memoria: si eliminano le tessere non visibili usate meno di recente
    if (TC.tiles.size > TMAX) {
      const old = [...TC.tiles].filter(([, t]) => t.u !== use).sort((a, b) => a[1].u - b[1].u);
      for (const [k, t] of old.slice(0, TC.tiles.size - TMAX)) { if (t.cv) tPool.push(t.cv); TC.tiles.delete(k); }
      tPool.length = Math.min(tPool.length, 16);
    }
    overlay();
  }
  function overlay() {
    ink.setTransform(DPR, 0, 0, DPR, 0, 0);
    S.labels = R.drawFrames(ink, S.frames, S.view, { W, H, dark: paperDark(), sel: S.selFrame, accent: ACCENT });
  }
  function liveStroke(a) {
    let pts;
    if (a.shape) { const r = avgR(a.pts); pts = a.shape.pts.flatMap(p => [p[0], p[1], r]); }
    else pts = a.pts.length > 9 ? G.interp(a.pts, 3 / S.view.z) : a.pts;
    return liveItem(a, pts, !!a.shape);
  }
  const liveItem = (a, pts, cw) => ({ type: 'stroke', tool: a.tool, color: a.color, pts, cw, bb: { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 } });
  /* Tratto in corso: la parte già definitiva (i segmenti Catmull-Rom che non cambiano più) viene
     "cotta" una volta sola su un canvas di appoggio; a ogni frame si ridisegna solo la coda.
     Così il costo per frame resta costante anche per tratti lunghissimi. */
  const bake = document.createElement('canvas'), bctx = bake.getContext('2d');
  function drawLiveStroke(a, pd) {
    const n = a.pts.length / 3, v = S.view, key = `${v.x}|${v.y}|${v.z}|${cLive.width}|${cLive.height}`;
    let L = a.lv;
    if (!L || L.key !== key) {
      if (bake.width !== cLive.width || bake.height !== cLive.height) { bake.width = cLive.width; bake.height = cLive.height; }
      bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, bake.width, bake.height);
      L = a.lv = { key, done: 0, last: null, step: 3 / v.z };
    }
    const o = { dark: pd, z: v.z, flat: true };
    const fin = n - 2; // segmenti [0, fin) definitivi
    if (fin > L.done) {
      const seg = L.last ? L.last.slice() : [];
      G.interpRange(a.pts, L.done, fin, L.step, seg);
      worldT(bctx);
      R.drawItem(bctx, liveItem(a, seg, false), o);
      L.last = seg.slice(-3); L.done = fin;
    }
    live.setTransform(1, 0, 0, 1, 0, 0);
    if (L.done) live.drawImage(bake, 0, 0);
    worldT(live);
    const tail = L.last ? L.last.slice() : [];
    if (n >= 2) G.interpRange(a.pts, L.done, n - 1, L.step, tail);
    const l = (n - 1) * 3; tail.push(a.pts[l], a.pts[l + 1], a.pts[l + 2]);
    R.drawItem(live, liveItem(a, tail, false), o);
  }
  let liveEmpty = false, uiEmpty = false;
  function drawLive() {
    const pd = paperDark(), a = S.act;
    const busy = (S.prev && S.prev.ids.size) || (a && a.kind === 'draw' && a.pts.length);
    if (!busy && liveEmpty) return;
    liveEmpty = !busy; cLive.style.visibility = busy ? '' : 'hidden'; // livello vuoto: il compositore lo salta
    live.setTransform(DPR, 0, 0, DPR, 0, 0);
    live.clearRect(0, 0, W, H);
    if (S.prev && S.prev.ids.size) {
      worldT(live);
      const t = S.prev.t, c = Math.cos(t.a) * t.s, s = Math.sin(t.a) * t.s;
      live.transform(c, s, -s, c, t.cx + t.dx - (c * t.cx - s * t.cy), t.cy + t.dy - (s * t.cx + c * t.cy));
      const list = S.prev.ghost ? [S.prev.ghost] : [...S.prev.ids].map(id => S.byId.get(id)).filter(Boolean).sort((p, q) => p.z - q.z);
      R.drawItems(live, list, { dark: pd, z: S.view.z * t.s });
    }
    if (a && a.kind === 'draw' && a.pts.length) {
      if (!a.shape && !a.straight && a.tool !== 'hl' && a.pts.length > 9) drawLiveStroke(a, pd);
      else { a.lv = null; worldT(live); R.drawItem(live, liveStroke(a), { dark: pd, z: S.view.z, flat: true }); }
    }
  }
  function selBox() {
    const bs = [...S.sel].map(id => S.byId.get(id)).filter(Boolean).map(i => i.bb);
    return G.union(bs);
  }
  function selCornersS() {
    const b = S.prev && S.prev.ghost ? S.prev.ghost.bb : selBox(); if (!b) return null;
    const t = S.prev ? S.prev.t : G.IDT, c = Math.cos(t.a) * t.s, s = Math.sin(t.a) * t.s;
    return [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => {
      const dx = x - t.cx, dy = y - t.cy;
      return toS(dx * c - dy * s + t.cx + t.dx, dx * s + dy * c + t.cy + t.dy);
    });
  }
  function drawUI() {
    const a = S.act, hv0 = P.hover;
    const busy = a || S.sel.size || S.selFrame || (hv0 && (S.tool === 'eraser' || hv0.eraser));
    if (!busy && uiEmpty) return;
    uiEmpty = !busy; cUI.style.visibility = busy ? '' : 'hidden';
    ui.setTransform(DPR, 0, 0, DPR, 0, 0);
    ui.clearRect(0, 0, W, H);
    ui.lineWidth = 1.5;
    if (a && a.kind === 'lasso' && a.pts.length > 1) {
      ui.setLineDash([6, 5]); ui.strokeStyle = ACCENT; ui.fillStyle = 'rgba(47,91,234,.07)';
      ui.beginPath(); a.pts.forEach(([x, y], i) => { const [sx, sy] = toS(x, y); i ? ui.lineTo(sx, sy) : ui.moveTo(sx, sy); });
      ui.closePath(); ui.fill(); ui.stroke(); ui.setLineDash([]);
    }
    if (a && a.kind === 'fnew') {
      const [x0, y0] = toS(Math.min(a.x0, a.x1), Math.min(a.y0, a.y1)), [x1, y1] = toS(Math.max(a.x0, a.x1), Math.max(a.y0, a.y1));
      ui.setLineDash([8, 6]); ui.strokeStyle = ACCENT; ui.strokeRect(x0, y0, x1 - x0, y1 - y0); ui.setLineDash([]);
    }
    if (S.sel.size && !(a && a.kind === 'lasso')) {
      const cs = selCornersS();
      if (cs) {
        ui.strokeStyle = ACCENT; ui.setLineDash([5, 4]);
        ui.beginPath(); cs.forEach(([x, y], i) => i ? ui.lineTo(x, y) : ui.moveTo(x, y)); ui.closePath(); ui.stroke(); ui.setLineDash([]);
        const tc = [(cs[0][0] + cs[1][0]) / 2, (cs[0][1] + cs[1][1]) / 2];
        const rot = rotHandle(cs);
        ui.beginPath(); ui.moveTo(tc[0], tc[1]); ui.lineTo(rot[0], rot[1]); ui.stroke();
        ui.fillStyle = '#fff';
        for (const [x, y] of cs) { ui.beginPath(); ui.rect(x - 6, y - 6, 12, 12); ui.fill(); ui.stroke(); }
        ui.beginPath(); ui.arc(rot[0], rot[1], 7, 0, Math.PI * 2); ui.fill(); ui.stroke();
        // testo: maniglie ai lati per cambiare la larghezza delle righe
        if (widthItem()) widthHandlesS(cs).forEach(([x, y], i) => { ui.beginPath(); i < 2 ? ui.roundRect(x - 4, y - 12, 8, 24, 4) : ui.roundRect(x - 12, y - 4, 24, 8, 4); ui.fill(); ui.stroke(); });
      }
    }
    const f = S.frames.find(x => x.id === S.selFrame);
    if (f && !f.locked) {
      ui.fillStyle = '#fff'; ui.strokeStyle = ACCENT;
      for (const [x, y] of frameCornersS(f)) { ui.beginPath(); ui.rect(x - 6, y - 6, 12, 12); ui.fill(); ui.stroke(); }
    }
    const hv = P.hover;
    const eraserOn = (a && a.kind === 'erase') || (!a && hv && (S.tool === 'eraser' || hv.eraser));
    if (eraserOn && hv) {
      const r = S.opts.eraser.size / 2;
      ui.strokeStyle = darkUI() ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.55)';
      ui.beginPath(); ui.arc(hv.x, hv.y, r, 0, Math.PI * 2); ui.stroke();
    }
    if (a && a.kind === 'draw' && a.shape) {
      const [sx, sy] = [P.hover ? P.hover.x : 0, P.hover ? P.hover.y : 0];
      ui.font = `600 12px ${R.FONT}`; ui.fillStyle = ACCENT;
      ui.fillText(SHAPE_NAMES[a.shape.kind] || '', sx + 14, sy - 14);
    }
  }
  const SHAPE_NAMES = { line: 'Linea', arrow: 'Freccia', rect: 'Rettangolo', circle: 'Cerchio', ellipse: 'Ellisse', triangle: 'Triangolo' };
  function rotHandle(cs) {
    const tc = [(cs[0][0] + cs[1][0]) / 2, (cs[0][1] + cs[1][1]) / 2], bc = [(cs[2][0] + cs[3][0]) / 2, (cs[2][1] + cs[3][1]) / 2];
    const dx = tc[0] - bc[0], dy = tc[1] - bc[1], l = Math.hypot(dx, dy) || 1;
    return [tc[0] + dx / l * 30, tc[1] + dy / l * 30];
  }
  const frameCornersS = f => [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.h], [f.x, f.y + f.h]].map(([x, y]) => toS(x, y));

  /* minimappa */
  let miniMap = null;
  function drawMini() {
    if (!S.set.mini || !S.doc) return;
    const MW = mini.width = mini.clientWidth * DPR || 1, MH = mini.height = mini.clientHeight * DPR || 1;
    const [vx0, vy0] = toW(0, 0), [vx1, vy1] = toW(W, H);
    const cb = contentBounds();
    const b = G.union([cb || { x0: vx0, y0: vy0, x1: vx1, y1: vy1 }, { x0: vx0, y0: vy0, x1: vx1, y1: vy1 }]);
    const pad = (b.x1 - b.x0) * 0.06 + 20;
    const sc = Math.min(MW / (b.x1 - b.x0 + pad * 2), MH / (b.y1 - b.y0 + pad * 2));
    const ox = (MW - (b.x1 - b.x0) * sc) / 2 - b.x0 * sc, oy = (MH - (b.y1 - b.y0) * sc) / 2 - b.y0 * sc;
    miniMap = { sc, ox, oy };
    const dk = darkUI();
    mctx.clearRect(0, 0, MW, MH);
    mctx.strokeStyle = dk ? 'rgba(255,255,255,.35)' : 'rgba(30,40,60,.35)'; mctx.lineWidth = DPR;
    for (const f of S.frames) mctx.strokeRect(f.x * sc + ox, f.y * sc + oy, f.w * sc, f.h * sc);
    mctx.fillStyle = dk ? 'rgba(230,235,245,.6)' : 'rgba(30,35,50,.55)';
    let n = 0;
    for (const it of S.byId.values()) {
      if (n++ > 6000) break;
      const bb = it.bb;
      mctx.fillRect(bb.x0 * sc + ox, bb.y0 * sc + oy, Math.max(1, (bb.x1 - bb.x0) * sc), Math.max(1, (bb.y1 - bb.y0) * sc));
    }
    mctx.strokeStyle = ACCENT; mctx.lineWidth = 2 * DPR;
    mctx.strokeRect(vx0 * sc + ox, vy0 * sc + oy, (vx1 - vx0) * sc, (vy1 - vy0) * sc);
  }
  function miniNav(e) {
    if (!miniMap) return;
    const r = mini.getBoundingClientRect(), m = miniMap;
    const wx = ((e.clientX - r.left) * DPR - m.ox) / m.sc, wy = ((e.clientY - r.top) * DPR - m.oy) / m.sc;
    S.view.x = W / 2 - wx * S.view.z; S.view.y = H / 2 - wy * S.view.z;
    viewMoved(); need(8);
  }
  mini.addEventListener('pointerdown', e => { e.preventDefault(); mini.setPointerCapture(e.pointerId); miniNav(e); });
  mini.addEventListener('pointermove', e => { if (e.buttons) miniNav(e); });

  /* ---------- input ---------- */
  const P = { touches: new Map(), ignored: new Set(), g: null, penNear: false, lastPen: -1e9, hover: null, space: false, lastLabel: null };
  function penBusy() {
    const t = now();
    // penna che scrive, appena sollevata, o in hover attivo (gli eventi di hover arrivano di continuo:
    // se tacciono da mezzo secondo la penna è lontana, anche se Windows non l'ha segnalato)
    return (S.act && S.act.pType === 'pen') || t - P.lastPen < S.set.palmMs || (P.penNear && t - P.lastPen < 450);
  }
  function startAct(e, o) {
    S.act = { ...o, id: e.pointerId, pType: e.pointerType, lx: e.clientX, ly: e.clientY };
    try { stage.setPointerCapture(e.pointerId); } catch (_) { }
    return S.act;
  }
  function curve(p) {
    p = G.clamp(p, 0, 1);
    return S.set.curve === 'soft' ? Math.pow(p, 0.55) : S.set.curve === 'firm' ? Math.pow(p, 1.7) : p;
  }
  const avgR = p => { let s = 0, n = 0; for (let i = 2; i < p.length; i += 3) { s += p[i]; n++; } return n ? s / n : 1; };

  function lockedFrameAt(x, y) { return S.frames.find(f => f.locked && x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h); }
  function protectedItem(it) { if (it.locked) return true; const [cx, cy] = G.center(it.bb); return !!lockedFrameAt(cx, cy); }

  stage.addEventListener('pointerdown', e => {
    const t = e.pointerType;
    if (t === 'pen') { P.lastPen = now(); P.penNear = true; cancelGesture(true); }
    if (t === 'touch') {
      const draws = S.set.fingerDraw && !P.touches.size && !S.act;
      if (!draws) { touchDown(e); return; }
      if (penBusy()) { P.ignored.add(e.pointerId); return; }
    }
    if (S.act) return;
    e.preventDefault();
    A.onPointerStart();
    begin(e);
  });
  stage.addEventListener('pointermove', e => {
    const t = e.pointerType;
    if (t === 'pen') { P.lastPen = now(); if (!e.buttons) P.penNear = true; }
    if (t === 'touch' && P.touches.has(e.pointerId)) { touchMove(e); return; }
    // dito scartato mentre la penna era vicina: se la penna se n'è andata ed è un polpastrello
    // (non un palmo, che ha un'area di contatto grande), il gesto riparte da qui
    if (t === 'touch' && P.ignored.has(e.pointerId)) {
      if (!penBusy() && !(e.width > 40 || e.height > 40)) { P.ignored.delete(e.pointerId); touchDown(e); }
      return;
    }
    if (t !== 'touch') {
      P.hover = { x: e.clientX, y: e.clientY, eraser: t === 'pen' && (e.buttons & 32) };
      if ((S.tool === 'eraser' || S.act) && !S.act?.kind?.startsWith('pan')) need(4);
    }
    if (S.act && e.pointerId === S.act.id) move(e);
  });
  const up = e => {
    if (e.pointerType === 'pen') P.lastPen = now();
    if (e.pointerType === 'touch') { P.ignored.delete(e.pointerId); if (P.touches.has(e.pointerId)) { touchUp(e); return; } }
    if (S.act && e.pointerId === S.act.id) end(e);
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerleave', e => {
    if (e.pointerType === 'pen' && !e.buttons) { P.penNear = false; P.lastPen = now(); }
    if (e.pointerType !== 'touch') { P.hover = null; need(4); }
  });
  stage.addEventListener('contextmenu', e => e.preventDefault());

  /* dita: pan, pinch-zoom, tap a 2/3 dita */
  function touchDown(e) {
    if (penBusy()) { P.ignored.add(e.pointerId); return; }
    if (S.act && S.act.pType === 'touch') { const a = S.act; abort(); P.touches.set(a.id, { x: a.lx, y: a.ly }); }
    try { stage.setPointerCapture(e.pointerId); } catch (_) { }
    P.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (!P.g) P.g = { t0: now(), max: 0, moved: false, last: null };
    P.g.max = Math.max(P.g.max, P.touches.size);
    P.g.last = gState();
    cancelAnimationFrame(anim);
  }
  function gState() {
    const v = [...P.touches.values()];
    if (!v.length) return null;
    if (v.length === 1) return { n: 1, mx: v[0].x, my: v[0].y, d: 1 };
    return { n: 2, mx: (v[0].x + v[1].x) / 2, my: (v[0].y + v[1].y) / 2, d: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) || 1 };
  }
  function touchMove(e) {
    if (penBusy()) { cancelGesture(true); return; }
    const t = P.touches.get(e.pointerId);
    t.x = e.clientX; t.y = e.clientY;
    if (t.x0 !== undefined && Math.hypot(t.x - t.x0, t.y - t.y0) > 10) P.g.moved = true;
    const g = gState(), l = P.g.last;
    P.g.last = g;
    if (!l || l.n !== g.n) return;
    if (g.n === 1 && S.set.oneFinger !== 'pan') return;
    S.view.x += g.mx - l.mx; S.view.y += g.my - l.my;
    if (g.n === 2) zoomAt(g.mx, g.my, g.d / l.d); else viewMoved();
  }
  function touchUp(e) {
    P.touches.delete(e.pointerId);
    if (!P.g) return;
    P.g.last = gState();
    if (!P.touches.size) {
      const g = P.g; P.g = null;
      if (S.set.tapGestures && !g.moved && now() - g.t0 < 320 && !penBusy()) {
        if (g.max === 2) { undo(); A.toast('Annulla'); } else if (g.max === 3) { redo(); A.toast('Ripeti'); }
      }
    }
  }
  function cancelGesture(ignore) {
    if (!P.touches.size) return;
    if (ignore) for (const id of P.touches.keys()) P.ignored.add(id);
    P.touches.clear(); P.g = null;
  }

  /* mouse: rotellina */
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * k, dy = e.deltaY * k;
    if (e.ctrlKey || (S.set.wheel === 'zoom' && !e.shiftKey && !dx)) zoomAt(e.clientX, e.clientY, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018)));
    else if (e.shiftKey && !dx) pan(-dy, 0);
    else pan(-dx, -dy);
  }, { passive: false });

  /* dispatcher */
  function begin(e) {
    const sx = e.clientX, sy = e.clientY, [wx, wy] = toW(sx, sy);
    const pen = e.pointerType === 'pen', mouse = e.pointerType === 'mouse';
    const tail = pen && (e.button === 5 || (e.buttons & 32));
    const barrel = pen && (e.button === 2 || (e.buttons & 2));
    if (mouse && e.button === 2) return;
    if ((mouse && e.button === 1) || P.space) { startAct(e, { kind: 'pan' }); stage.style.cursor = 'grabbing'; return; }
    if (S.textEd) A.commitText();
    const tool = tail ? 'eraser' : barrel ? S.set.barrel : S.tool;
    if (!tail && !barrel) {
      const h = hitSel(sx, sy);
      if (h) return startSel(e, h, wx, wy);
      const fh = hitFrameUI(sx, sy);
      if (fh) return startFrame(e, fh, wx, wy);
    }
    if (S.sel.size) clearSel();
    if (S.selFrame && tool !== 'frame') { S.selFrame = null; A.onSel(); need(5); }
    if (tool === 'pen' || tool === 'marker' || tool === 'hl') {
      if (lockedFrameAt(wx, wy)) { A.toast('Questa pagina è bloccata'); return; }
      return startDraw(e, tool);
    }
    if (tool === 'eraser') return startErase(e, wx, wy);
    if (tool === 'lasso') { startAct(e, { kind: 'lasso', pts: [[wx, wy]] }); return; }
    if (tool === 'text') { startAct(e, { kind: 'text', wx, wy }); return; }
    if (tool === 'frame') { startAct(e, { kind: 'fnew', x0: wx, y0: wy, x1: wx, y1: wy }); return; }
    if (tool === 'fill') { if (lockedFrameAt(wx, wy)) { A.toast('Questa pagina è bloccata'); return; } bucket(wx, wy); return; }
  }
  function move(e) {
    const a = S.act, [wx, wy] = toW(e.clientX, e.clientY);
    const dsx = e.clientX - a.lx, dsy = e.clientY - a.ly;
    switch (a.kind) {
      case 'pan': pan(dsx, dsy); break;
      case 'draw': {
        if (a.shape) break;
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        let added = false;
        for (const ev of (evs.length ? evs : [e])) added = addPt(a, ev, e.shiftKey) || added;
        if (added) armHold(a);
        need(2); break;
      }
      case 'erase': {
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        for (const ev of (evs.length ? evs : [e])) {
          const [x, y] = toW(ev.clientX, ev.clientY);
          eraseSeg(a, a.wx, a.wy, x, y); a.wx = x; a.wy = y;
        }
        break;
      }
      case 'lasso': {
        const l = a.pts[a.pts.length - 1];
        if (Math.hypot(wx - l[0], wy - l[1]) * S.view.z > 3) { a.pts.push([wx, wy]); need(4); }
        break;
      }
      case 'sel': selMove(a, wx, wy, e.shiftKey); break;
      case 'fmove': {
        const dx = wx - a.sw[0], dy = wy - a.sw[1];
        if (Math.hypot(dx, dy) * S.view.z > 3) a.moved = true;
        if (!a.moved) break;
        a.f.x = a.orig.x + dx; a.f.y = a.orig.y + dy;
        for (const n of a.nested) { n.f.x = n.x + dx; n.f.y = n.y + dy; }
        S.prev.t = { ...G.IDT, dx, dy };
        need(7); break;
      }
      case 'fresize': {
        const f = a.f, o = a.orig, c = a.corner;
        let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
        if (c === 0 || c === 3) x0 = wx; else x1 = wx;
        if (c === 0 || c === 1) y0 = wy; else y1 = wy;
        f.x = Math.min(x0, x1); f.y = Math.min(y0, y1); f.w = Math.max(40, Math.abs(x1 - x0)); f.h = Math.max(40, Math.abs(y1 - y0));
        need(5); break;
      }
      case 'fnew': a.x1 = wx; a.y1 = wy; need(4); break;
      case 'text': break;
    }
    a.lx = e.clientX; a.ly = e.clientY;
  }
  function end(e) {
    const a = S.act;
    try { stage.releasePointerCapture(a.id); } catch (_) { }
    S.act = null;
    switch (a.kind) {
      case 'pan': stage.style.cursor = ''; A.onTool(); break;
      case 'draw': endDraw(a); break;
      case 'erase': liveCommit(a.acc); break;
      case 'lasso': endLasso(a); break;
      case 'sel': endSel(a); break;
      case 'fmove': {
        S.prev = null;
        if (a.moved) {
          const t = { ...G.IDT, dx: a.f.x - a.orig.x, dy: a.f.y - a.orig.y };
          const ch = [...a.members].map(id => ({ id, b: S.byId.get(id), a: G.xform(S.byId.get(id), t) }));
          ch.forEach(c => applyItem(c.id, c.a));
          commit(ch, a.fb);
        } else if (P.lastLabel && P.lastLabel.id === a.f.id && now() - P.lastLabel.t < 400) A.renameFrame(a.f.id);
        P.lastLabel = { id: a.f.id, t: now() };
        need(7); break;
      }
      case 'fresize': commit([], a.fb); break;
      case 'fnew': {
        const x0 = Math.min(a.x0, a.x1), y0 = Math.min(a.y0, a.y1), w = Math.abs(a.x1 - a.x0), h = Math.abs(a.y1 - a.y0);
        if (w * S.view.z > 24 && h * S.view.z > 24) addFrame({ x: x0, y: y0, w, h });
        need(4); break;
      }
      case 'text': {
        const hit = topAt(a.wx, a.wy, it => it.type === 'text');
        A.openText(hit, a.wx, a.wy);
        break;
      }
    }
    need(4);
  }
  function abort() {
    const a = S.act; if (!a) return;
    S.act = null;
    if (a.kind === 'erase') liveCommit(a.acc);
    if (a.kind === 'draw') clearTimeout(a.ht);
    S.prev = null; need(7);
  }

  /* --- disegno --- */
  function startDraw(e, tool) {
    adaptScale();
    const o = S.opts[tool];
    const a = startAct(e, { kind: 'draw', tool, color: o.color, size: o.size, pts: [], sm: null, shape: null, straight: tool === 'hl' && o.straight });
    cLive.style.mixBlendMode = tool === 'hl' ? (paperDark() ? 'screen' : 'multiply') : 'normal';
    addPt(a, e, e.shiftKey);
    need(2);
  }
  function addPt(a, e, straight) {
    const [wx, wy] = toW(e.clientX, e.clientY), z = S.view.z;
    let p = e.pointerType === 'pen' ? Math.max(e.pressure || 0, 0.04) : 0.5;
    let x = wx, y = wy;
    const L = a.pts.length;
    if (a.sm && !a.straight && !straight) {
      const k = S.set.stab / 100 * 0.82;
      x = a.sm[0] + (wx - a.sm[0]) * (1 - k); y = a.sm[1] + (wy - a.sm[1]) * (1 - k);
    }
    a.sm = [x, y];
    if (L && Math.hypot(x - a.pts[L - 3], y - a.pts[L - 2]) * z < 0.9) return false;
    let r;
    const u = U();
    if (a.tool === 'pen') r = a.size / 2 * u * (S.set.minW + (1 - S.set.minW) * curve(p));
    else if (a.tool === 'marker') {
      const dir = L ? Math.atan2(y - a.pts[L - 2], x - a.pts[L - 3]) : null;
      const f = dir === null ? 0.6 : 0.26 + 0.74 * Math.abs(Math.sin(dir - Math.PI / 4));
      const tilt = Math.min(Math.hypot(e.tiltX || 0, e.tiltY || 0), 70) / 70;
      r = a.size / 2 * u * f * (1 + tilt * 0.9) * (e.pointerType === 'pen' ? 0.6 + 0.4 * curve(p) : 1);
    } else r = a.size / 2 * u;
    if (L && a.tool !== 'hl') r = a.pts[L - 1] * 0.4 + r * 0.6;
    if (a.straight || straight) {
      if (L >= 3) a.pts.length = 3;
      if (L === 0) { a.pts.push(x, y, r); return true; }
      a.pts.push(x, y, a.tool === 'hl' ? r : a.pts[2]);
      return false;
    }
    a.pts.push(x, y, r);
    if (a.tool === 'marker' && L === 3) a.pts[2] = r;
    return true;
  }
  function armHold(a) {
    clearTimeout(a.ht);
    if (!S.set.shapes || a.shape || a.straight || a.pts.length < 15) return;
    a.ht = setTimeout(() => {
      if (S.act !== a) return;
      const res = G.recognize(a.pts, a.tool !== 'hl');
      if (res) { a.shape = res; need(6); try { navigator.vibrate && navigator.vibrate(8); } catch (_) { } }
    }, S.set.holdMs);
  }
  function endDraw(a) {
    clearTimeout(a.ht);
    cLive.style.mixBlendMode = 'normal';
    if (!a.pts.length) { need(2); return; }
    let it;
    if (a.shape) {
      const r = a.tool === 'pen' ? Math.max(avgR(a.pts), a.size * 0.35 * U()) : avgR(a.pts);
      it = { tool: a.tool, pts: a.shape.pts.flatMap(p => [p[0], p[1], r]), cw: true, closed: !!a.shape.closed };
    } else {
      const pts = a.pts.length > 6 && !a.straight ? G.interp(a.pts, 2.2 / S.view.z) : a.pts.slice();
      it = { tool: a.tool, pts, cw: a.tool === 'hl' };
      if (a.straight && a.tool === 'hl') it.sq = true;
    }
    Object.assign(it, { id: G.uid(), type: 'stroke', color: a.color, z: nextZ() });
    edit([{ id: it.id, a: finish(it) }]);
    need(3);
  }

  /* --- gomma --- */
  function startErase(e, wx, wy) {
    const a = startAct(e, { kind: 'erase', mode: S.opts.eraser.mode, r: S.opts.eraser.size / 2 / S.view.z, acc: new Map(), wx, wy });
    eraseSeg(a, wx, wy, wx, wy);
  }
  function eraseSeg(a, x0, y0, x1, y1) {
    const r = a.r;
    const cand = query(Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r);
    let ch = false;
    for (const it of cand) {
      if (protectedItem(it) || !G.sweepHit(it, x0, y0, x1, y1, r)) continue;
      if (a.mode === 'stroke') { liveSet(a.acc, it.id, null); ch = true; }
      else if (it.type === 'stroke') ch = split(a, it, x0, y0, x1, y1, r) || ch;
    }
    if (ch) need(1);
  }
  function split(a, it, x0, y0, x1, y1, r) {
    const p = it.pts, n = p.length / 3, pieces = [];
    let cur = [], removed = 0;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      if (G.distSeg(p[k], p[k + 1], x0, y0, x1, y1) <= r + p[k + 2] * 0.5) { removed++; if (cur.length) { pieces.push(cur); cur = []; } }
      else cur.push(p[k], p[k + 1], p[k + 2]);
    }
    if (cur.length) pieces.push(cur);
    if (!removed) return false;
    liveSet(a.acc, it.id, null);
    for (const pc of pieces) {
      if (pc.length < 6 && n > 2) continue;
      const ni = finish({ ...it, id: G.uid(), pts: pc, closed: false });
      liveSet(a.acc, ni.id, ni);
    }
    return true;
  }

  /* --- secchiello: riempie l'area chiusa sotto il punto toccato --- */
  function bucket(wx, wy) {
    const o = S.opts.fill;
    const ex = topAt(wx, wy, it => it.type === 'fill');
    if (ex) { if (ex.color !== o.color) edit([{ id: ex.id, a: { ...ex, color: o.color } }]); return; }
    const [vx0, vy0] = toW(0, 0), [vx1, vy1] = toW(W, H);
    const sc = Math.min(S.view.z, 1800 / (vx1 - vx0), 1800 / (vy1 - vy0));
    const gw = Math.ceil((vx1 - vx0) * sc), gh = Math.ceil((vy1 - vy0) * sc);
    const gapW = o.gap / S.view.z, gpx = Math.max(1, Math.round(gapW * sc));
    const cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(sc, 0, 0, sc, -vx0 * sc, -vy0 * sc);
    for (const it of query(vx0, vy0, vx1, vy1)) {
      if (it.type !== 'stroke' || it.tool === 'hl') continue;
      const t = { ...it, color: '#000000', tool: 'pen', pts: it.pts.map((v, k) => k % 3 === 2 ? v + gapW : v), bb: { x0: it.bb.x0 - gapW, y0: it.bb.y0 - gapW, x1: it.bb.x1 + gapW, y1: it.bb.y1 + gapW } };
      R.drawItem(ctx, t, { dark: false, z: sc, flat: true });
    }
    const px = ctx.getImageData(0, 0, gw, gh).data, N = gw * gh;
    const wall = new Uint8Array(N);
    for (let i = 0; i < N; i++) wall[i] = px[i * 4 + 3] > 40 ? 1 : 0;
    const sx = Math.floor((wx - vx0) * sc), sy = Math.floor((wy - vy0) * sc);
    if (sx < 0 || sy < 0 || sx >= gw || sy >= gh || wall[sy * gw + sx]) { A.toast('Tocca dentro una forma chiusa'); return; }
    // flood fill a scansione
    const m = new Uint8Array(N), st = [sx, sy];
    let open = false, bx0 = sx, bx1 = sx, by0 = sy, by1 = sy;
    while (st.length) {
      const y = st.pop(), x0 = st.pop();
      let x = x0;
      while (x >= 0 && !wall[y * gw + x] && !m[y * gw + x]) x--;
      x++;
      let up = false, dn = false;
      for (; x < gw && !wall[y * gw + x] && !m[y * gw + x]; x++) {
        m[y * gw + x] = 1;
        if (x === 0 || x === gw - 1 || y === 0 || y === gh - 1) open = true;
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
        if (y > 0) { const f = !wall[(y - 1) * gw + x] && !m[(y - 1) * gw + x]; if (f && !up) st.push(x, y - 1); up = f; }
        if (y < gh - 1) { const f = !wall[(y + 1) * gw + x] && !m[(y + 1) * gw + x]; if (f && !dn) st.push(x, y + 1); dn = f; }
      }
      if (open) break;
    }
    if (open) { A.toast('La forma non è chiusa, oppure esce dallo schermo: chiudila o riduci lo zoom'); return; }
    // allarga il riempimento fin sotto l'inchiostro (compensa l'ispessimento usato per chiudere i buchi)
    const k = gpx + 1;
    bx0 = Math.max(0, bx0 - k); by0 = Math.max(0, by0 - k); bx1 = Math.min(gw - 1, bx1 + k); by1 = Math.min(gh - 1, by1 + k);
    const tmp = new Uint8Array(N);
    for (let y = by0; y <= by1; y++) { let run = -1e9; for (let x = bx0; x <= bx1; x++) { if (m[y * gw + x]) run = x; if (x - run <= k) tmp[y * gw + x] = 1; } run = 1e9; for (let x = bx1; x >= bx0; x--) { if (m[y * gw + x]) run = x; if (run - x <= k) tmp[y * gw + x] = 1; } }
    const g = new Uint8Array(N);
    for (let x = bx0; x <= bx1; x++) { let run = -1e9; for (let y = by0; y <= by1; y++) { if (tmp[y * gw + x]) run = y; if (y - run <= k) g[y * gw + x] = 1; } run = 1e9; for (let y = by1; y >= by0; y--) { if (tmp[y * gw + x]) run = y; if (run - y <= k) g[y * gw + x] = 1; } }
    const loops = traceLoops(g, gw, gh, bx0, by0, bx1, by1).map(l => {
      const q = []; for (let i = 0; i < l.length; i += 2) q.push(vx0 + l[i] / sc, vy0 + l[i + 1] / sc); return q;
    });
    if (!loops.length) return;
    const it = finish({ id: G.uid(), type: 'fill', color: o.color, loops, z: nextZ() });
    edit([{ id: it.id, a: it }]);
  }
  // marching squares: contorni chiusi (esterni e buchi) della maschera, semplificati
  function traceLoops(g, gw, gh, bx0, by0, bx1, by1) {
    const v = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh) ? 0 : g[y * gw + x];
    const RW = 2 * gw + 8, key = (a, b) => (b + 4) * RW + (a + 4);
    const segs = [], adj = new Map();
    const add = (a, b) => { const i = segs.length / 2; segs.push(a, b); for (const p of [a, b]) { const kk = key(p[0], p[1]); const l = adj.get(kk); l ? l.push(i) : adj.set(kk, [i]); } };
    for (let y = by0 - 1; y <= by1; y++) for (let x = bx0 - 1; x <= bx1; x++) {
      const c = (v(x, y) << 3) | (v(x + 1, y) << 2) | (v(x + 1, y + 1) << 1) | v(x, y + 1);
      if (c === 0 || c === 15) continue;
      const T = [2 * x + 1, 2 * y], Rr = [2 * x + 2, 2 * y + 1], B = [2 * x + 1, 2 * y + 2], L = [2 * x, 2 * y + 1];
      switch (c) {
        case 1: case 14: add(L, B); break; case 2: case 13: add(B, Rr); break; case 3: case 12: add(L, Rr); break;
        case 4: case 11: add(T, Rr); break; case 6: case 9: add(T, B); break; case 7: case 8: add(L, T); break;
        case 5: add(T, Rr); add(L, B); break; case 10: add(L, T); add(B, Rr); break;
      }
    }
    const used = new Uint8Array(segs.length / 2), loops = [];
    for (let s0 = 0; s0 < used.length; s0++) {
      if (used[s0]) continue;
      used[s0] = 1;
      const start = segs[s0 * 2]; let cur = segs[s0 * 2 + 1];
      const pts = [start, cur];
      for (let guard = 0; guard < 2e6; guard++) {
        const l = adj.get(key(cur[0], cur[1])) || [];
        const nx = l.find(i => !used[i]);
        if (nx === undefined) break;
        used[nx] = 1;
        const a = segs[nx * 2], b = segs[nx * 2 + 1];
        cur = (a[0] === cur[0] && a[1] === cur[1]) ? b : a;
        if (cur[0] === start[0] && cur[1] === start[1]) break;
        pts.push(cur);
      }
      if (pts.length < 6) continue;
      const P = simplify(pts.map(p => [p[0] / 2 + 0.5, p[1] / 2 + 0.5]), 0.7);
      if (P.length >= 3) loops.push(P.flat());
    }
    return loops;
  }
  function simplify(P, eps) {
    const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
    const stack = [[0, P.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop(); let md = 0, mi = -1;
      for (let i = a + 1; i < b; i++) { const d = G.distSeg(P[i][0], P[i][1], P[a][0], P[a][1], P[b][0], P[b][1]); if (d > md) { md = d; mi = i; } }
      if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
    }
    return P.filter((_, i) => keep[i]);
  }

  /* --- lazo e selezione --- */
  function topAt(wx, wy, filter) {
    const r = 6 / S.view.z, list = query(wx - r, wy - r, wx + r, wy + r).reverse();
    return list.find(it => (!filter || filter(it)) && !protectedItem(it) && G.hitItem(it, wx, wy, r)) || null;
  }
  function endLasso(a) {
    const pts = a.pts;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    S.sel.clear();
    if (len * S.view.z < 8) {
      const it = topAt(pts[0][0], pts[0][1]);
      if (it) S.sel.add(it.id);
    } else {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      for (const it of query(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)))
        if (!protectedItem(it) && G.inLasso(it, pts)) S.sel.add(it.id);
    }
    A.onSel(); need(5);
  }
  function clearSel() { if (!S.sel.size) return; S.sel.clear(); A.onSel(); need(5); }
  /* --- larghezza del testo: maniglie ai lati di un testo selezionato da solo (non ruotato);
     tirandole le righe si ridistribuiscono, la grandezza dei caratteri non cambia --- */
  function wrapText(src, size, maxW) {
    const out = [];
    for (const para of String(src).split('\n')) {
      let line = '';
      for (const w of para.split(/[ \t]+/).filter(Boolean)) {
        const t = line ? line + ' ' + w : w;
        if (line && R.measure(t, size).w > maxW) { out.push(line); line = w; } else line = t;
      }
      out.push(line);
    }
    return out.join('\n');
  }
  function widthItem() {
    if (S.sel.size !== 1) return null;
    const it = S.byId.get([...S.sel][0]);
    return it && it.type === 'text' && !it.locked && Math.abs(Math.sin(it.rot || 0)) < 1e-3 ? it : null;
  }
  // centri dei lati: sinistro, destro (larghezza), alto, basso (altezza)
  const midS = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  function widthHandlesS(cs) { return [midS(cs[0], cs[3]), midS(cs[1], cs[2]), midS(cs[0], cs[1]), midS(cs[3], cs[2])]; }
  // altezza voluta → la larghezza più stretta in cui il testo sta in quel numero di righe
  function fitHeight(it, hgt, bottom) {
    const flat = s => String(s).replace(/\s+/g, ' ').trim();
    const src = it.raw && flat(it.raw) === flat(it.text) ? it.raw : it.text;
    const lh = it.size * 1.3, n = Math.max(1, Math.floor((hgt + lh * 0.5) / lh));
    let lo = it.size * 3, hi = Math.max(lo, ...String(src).split('\n').map(p => R.measure(p, it.size).w)) + 1;
    if (wrapText(src, it.size, hi).split('\n').length > n) return reflowText(it, hi);
    for (let k = 0; k < 18 && hi - lo > 1 / S.view.z; k++) {
      const mid = (lo + hi) / 2;
      if (wrapText(src, it.size, mid).split('\n').length <= n) hi = mid; else lo = mid;
    }
    const o = reflowText(it, hi);
    if (bottom !== undefined) { o.y = bottom - o.h; finish(o); }
    return o;
  }
  function reflowText(it, maxW, right) {
    // testo dettato: si riparte dal testo originale; testo scritto a mano: i ritorni a capo restano paragrafi
    const flat = s => String(s).replace(/\s+/g, ' ').trim();
    const src = it.raw && flat(it.raw) === flat(it.text) ? it.raw : it.text;
    const text = wrapText(src, it.size, maxW), m = R.measure(text, it.size);
    const x = right === undefined ? it.x : right - m.w;
    return finish({ ...it, text, raw: src, maxW, w: m.w, h: m.h, x });
  }
  function hitSel(sx, sy) {
    if (!S.sel.size) return null;
    const cs = selCornersS(); if (!cs) return null;
    const rot = rotHandle(cs);
    if (Math.hypot(sx - rot[0], sy - rot[1]) < 18) return { h: 'rot' };
    for (let i = 0; i < 4; i++) if (Math.hypot(sx - cs[i][0], sy - cs[i][1]) < 16) return { h: 'scale', i };
    if (widthItem()) {
      const wh = widthHandlesS(cs);
      for (let i = 0; i < 2; i++) if (Math.abs(sx - wh[i][0]) < 14 && Math.abs(sy - wh[i][1]) < 22) return { h: 'width', i };
      for (let i = 2; i < 4; i++) if (Math.abs(sx - wh[i][0]) < 22 && Math.abs(sy - wh[i][1]) < 14) return { h: 'height', i };
    }
    const xs = cs.map(c => c[0]), ys = cs.map(c => c[1]);
    if (sx > Math.min(...xs) - 8 && sx < Math.max(...xs) + 8 && sy > Math.min(...ys) - 8 && sy < Math.max(...ys) + 8) return { h: 'move' };
    return null;
  }
  function startSel(e, h, wx, wy) {
    const bb = selBox();
    const a = startAct(e, { kind: 'sel', h: h.h, i: h.i, bb, sw: [wx, wy], t: { ...G.IDT } });
    S.prev = { ids: new Set(S.sel), t: a.t };
    A.onSel(true); need(7);
  }
  function selMove(a, wx, wy, shift) {
    const b = a.bb;
    let t;
    if (a.h === 'width') {
      const it = S.byId.get([...S.sel][0]); if (!it) return;
      const minW = it.size * 3, right = it.x + it.w;
      const maxW = Math.max(minW, a.i === 1 ? wx - it.x : right - wx);
      if (!a.ghost || Math.abs(a.ghost.maxW - maxW) > 0.5 / S.view.z) a.ghost = reflowText(it, maxW, a.i === 0 ? right : undefined);
      S.prev.ghost = a.ghost; need(6);
      return;
    }
    if (a.h === 'height') {
      const it = S.byId.get([...S.sel][0]); if (!it) return;
      const bottom = it.y + it.h, hgt = Math.max(it.size * 1.3, a.i === 3 ? wy - it.y : bottom - wy);
      const n = Math.max(1, Math.floor((hgt + it.size * 0.65) / (it.size * 1.3)));
      if (!a.ghost || a.lines !== n) { a.lines = n; a.ghost = fitHeight(it, hgt, a.i === 2 ? bottom : undefined); }
      S.prev.ghost = a.ghost; need(6);
      return;
    }
    if (a.h === 'move') t = { ...G.IDT, dx: wx - a.sw[0], dy: wy - a.sw[1] };
    else if (a.h === 'scale') {
      const cs = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]], an = cs[(a.i + 2) % 4], c0 = cs[a.i];
      const vx = c0[0] - an[0], vy = c0[1] - an[1];
      const s = Math.max(0.03, ((wx - an[0]) * vx + (wy - an[1]) * vy) / (vx * vx + vy * vy || 1));
      t = { cx: an[0], cy: an[1], s, a: 0, dx: 0, dy: 0 };
    } else {
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      let ang = Math.atan2(wy - cy, wx - cx) - Math.atan2(a.sw[1] - cy, a.sw[0] - cx);
      const st = shift ? 15 : 45, deg = ang * 180 / Math.PI, sn = Math.round(deg / st) * st;
      if (shift || Math.abs(deg - sn) < 4) ang = sn * Math.PI / 180;
      t = { cx, cy, s: 1, a: ang, dx: 0, dy: 0 };
    }
    a.t = t; S.prev.t = t; need(6);
  }
  function endSel(a) {
    const t = a.t, idt = Math.abs(t.dx) + Math.abs(t.dy) < 0.5 / S.view.z && Math.abs(t.s - 1) < 1e-3 && Math.abs(t.a) < 1e-3;
    S.prev = null;
    if (a.h === 'width' || a.h === 'height') { if (a.ghost) edit([{ id: a.ghost.id, a: a.ghost }]); }
    else if (!idt) edit([...S.sel].map(id => ({ id, a: G.xform(S.byId.get(id), t) })));
    A.onSel(); need(7);
  }
  const selItems = () => [...S.sel].map(id => S.byId.get(id)).filter(Boolean);
  function deleteSel() { if (!S.sel.size) return; edit([...S.sel].map(id => ({ id, a: null }))); S.sel.clear(); A.onSel(); }
  function insertItems(list, select = true) {
    const out = list.map(it => finish({ ...it, id: G.uid(), z: nextZ() }));
    edit(out.map(it => ({ id: it.id, a: it })));
    if (select) { S.sel = new Set(out.map(i => i.id)); A.onSel(); }
    return out;
  }
  function duplicateSel() {
    const off = 24 / S.view.z;
    insertItems(selItems().sort((a, b) => a.z - b.z).map(it => G.xform(it, { ...G.IDT, dx: off, dy: off })));
  }
  const CLIP_MARK = '⁣inchiostro-clip';
  function copySel() {
    if (!S.sel.size) return false;
    S.clip = selItems().sort((a, b) => a.z - b.z).map(i => ({ ...i })); S.clipN = 0;
    try { navigator.clipboard && navigator.clipboard.writeText(CLIP_MARK).catch(() => { }); } catch (_) { }
    return true;
  }
  function cutSel() { if (copySel()) deleteSel(); }
  function pasteInternal() {
    if (!S.clip) return;
    S.clipN++;
    const b = G.union(S.clip.map(i => i.bb)), [cx, cy] = toW(W / 2, H / 2);
    const off = 20 * S.clipN / S.view.z;
    const t = { ...G.IDT, dx: cx - (b.x0 + b.x1) / 2 + off, dy: cy - (b.y0 + b.y1) / 2 + off };
    insertItems(S.clip.map(i => G.xform(i, t)));
  }
  function recolorSel(color) {
    edit(selItems().filter(i => i.type !== 'image').map(i => ({ id: i.id, a: { ...i, color } })));
  }
  function lockSel() { edit(selItems().map(i => ({ id: i.id, a: { ...i, locked: true } }))); S.sel.clear(); A.onSel(); A.toast('Elementi bloccati come sfondo'); }
  function unlockAll() {
    const l = [...S.byId.values()].filter(i => i.locked);
    if (!l.length) { A.toast('Nessun elemento bloccato'); return; }
    edit(l.map(i => ({ id: i.id, a: { ...i, locked: false } }))); A.toast(`${l.length} elementi sbloccati`);
  }
  function zOrderSel(front) {
    const its = selItems().sort((a, b) => a.z - b.z);
    let minZ = Infinity; for (const i of S.byId.values()) minZ = Math.min(minZ, i.z);
    edit(its.map((i, k) => ({ id: i.id, a: { ...i, z: front ? nextZ() : minZ - its.length + k } })));
  }
  function selectAll() { S.sel = new Set([...S.byId.values()].filter(i => !protectedItem(i)).map(i => i.id)); A.onSel(); need(5); }

  /* --- cornici / pagine --- */
  function membersOf(f) {
    const ids = new Set();
    for (const it of query(f.x, f.y, f.x + f.w, f.y + f.h)) {
      const [cx, cy] = G.center(it.bb);
      if (cx >= f.x && cx <= f.x + f.w && cy >= f.y && cy <= f.y + f.h) ids.add(it.id);
    }
    return ids;
  }
  function addFrame(r, title) {
    const f = { id: G.uid(), x: r.x, y: r.y, w: r.w, h: r.h, title: title || '', color: null, locked: false, u: U() };
    frameEdit(() => S.frames.push(f));
    S.selFrame = f.id; A.onSel(); need(5);
    return f;
  }
  function frameFromSel() {
    const b = selBox(); if (!b) return;
    const m = 48 * U();
    addFrame({ x: b.x0 - m, y: b.y0 - m, w: b.x1 - b.x0 + m * 2, h: b.y1 - b.y0 + m * 2 });
    S.sel.clear(); A.onSel();
    A.toast('Pagina creata');
  }
  function addPreset(w, h) {
    adaptScale();
    const [cx, cy] = toW(W / 2, H / 2);
    w *= U(); h *= U();
    const f = addFrame({ x: cx - w / 2, y: cy - h / 2, w, h });
    fitRect({ x0: f.x, y0: f.y - 30, x1: f.x + f.w, y1: f.y + f.h });
  }
  function deleteFrame(id, withContent) {
    const f = S.frames.find(x => x.id === id); if (!f) return;
    const fb = cloneFrames();
    S.frames = S.frames.filter(x => x.id !== id);
    const ch = withContent ? [...membersOf(f)].map(i => ({ id: i, b: S.byId.get(i), a: null })) : [];
    ch.forEach(c => applyItem(c.id, null));
    commit(ch, fb);
    S.selFrame = null; A.onSel();
  }
  function hitFrameUI(sx, sy) {
    for (let i = S.labels.length - 1; i >= 0; i--) {
      const l = S.labels[i];
      if (sx >= l.x && sx <= l.x + l.w && sy >= l.y - 4 && sy <= l.y + l.h + 4) return { kind: 'move', f: S.frames.find(f => f.id === l.id) };
    }
    const f = S.frames.find(x => x.id === S.selFrame);
    if (f) {
      const cs = frameCornersS(f);
      if (!f.locked) for (let i = 0; i < 4; i++) if (Math.hypot(sx - cs[i][0], sy - cs[i][1]) < 16) return { kind: 'resize', f, corner: i };
      const [x0, y0] = cs[0], [x1, y1] = cs[2];
      const inO = sx > x0 - 8 && sx < x1 + 8 && sy > y0 - 8 && sy < y1 + 8, inI = sx > x0 + 8 && sx < x1 - 8 && sy > y0 + 8 && sy < y1 - 8;
      if (inO && !inI) return { kind: 'move', f };
    }
    return null;
  }
  function startFrame(e, h, wx, wy) {
    const f = h.f;
    if (S.sel.size) S.sel.clear();
    S.selFrame = f.id; A.onSel(); need(5);
    const fb = cloneFrames();
    if (h.kind === 'resize') { startAct(e, { kind: 'fresize', f, corner: h.corner, orig: { ...f }, fb }); return; }
    if (f.locked) { startAct(e, { kind: 'fmove', f, sw: [wx, wy], orig: { x: f.x, y: f.y }, members: new Set(), nested: [], fb, locked: true }); S.prev = { ids: new Set(), t: { ...G.IDT } }; return; }
    const nested = S.frames.filter(n => n !== f && n.x >= f.x && n.y >= f.y && n.x + n.w <= f.x + f.w && n.y + n.h <= f.y + f.h).map(n => ({ f: n, x: n.x, y: n.y }));
    const members = membersOf(f);
    startAct(e, { kind: 'fmove', f, sw: [wx, wy], orig: { x: f.x, y: f.y }, members, nested, fb, moved: false });
    S.prev = { ids: members, t: { ...G.IDT } };
  }
  function goToFrame(id) {
    const f = S.frames.find(x => x.id === id); if (!f) return;
    S.selFrame = id; A.onSel();
    fitRect({ x0: f.x, y0: f.y - 30, x1: f.x + f.w, y1: f.y + f.h }, true, 40);
  }

  /* --- tastiera --- */
  addEventListener('keydown', e => {
    const tg = e.target, typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable);
    if (typing) return;
    if (A.modalOpen()) { if (e.key === 'Escape') A.closeModal(); return; }
    const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (c) {
      if (k === 'z' && !e.shiftKey) { undo(); e.preventDefault(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { redo(); e.preventDefault(); }
      else if (k === 's') { e.preventDefault(); A.saveToFile(); }
      else if (k === 'c') { if (copySel()) e.preventDefault(); }
      else if (k === 'x') { if (S.sel.size) { cutSel(); e.preventDefault(); } }
      else if (k === 'd') { e.preventDefault(); duplicateSel(); }
      else if (k === 'a') { e.preventDefault(); selectAll(); }
      else if (k === '0') { e.preventDefault(); setZoom(1 / U()); }
      else if (k === '1') { e.preventDefault(); fitContent(); }
      else if (k === '=' || k === '+') { e.preventDefault(); setZoom(S.view.z * 1.25); }
      else if (k === '-') { e.preventDefault(); setZoom(S.view.z / 1.25); }
      else if (k === 'e') { e.preventDefault(); A.openExport(); }
      else if (k === 'o') { e.preventDefault(); A.openLibrary(); }
      return;
    }
    if (e.key === ' ') { if (!P.space) { P.space = true; stage.style.cursor = 'grab'; } e.preventDefault(); return; }
    const tools = { 1: 'pen', 2: 'marker', 3: 'hl', 4: 'eraser', 5: 'lasso', 6: 'text', 7: 'frame', 8: 'fill', b: 'fill', p: 'pen', m: 'marker', h: 'hl', e: 'eraser', l: 'lasso', t: 'text', f: 'frame' };
    if (tools[k]) { A.setTool(tools[k]); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (S.sel.size) deleteSel(); else if (S.selFrame) deleteFrame(S.selFrame, false); }
    else if (e.key === 'Escape') { clearSel(); S.selFrame = null; A.onSel(); need(5); A.closePops(); }
    else if (k === '[' || k === ']') { A.bumpSize(k === ']' ? 1 : -1); }
    else if (k === 'g') { if (S.sel.size) frameFromSel(); }
  });
  addEventListener('keyup', e => { if (e.key === ' ') { P.space = false; stage.style.cursor = ''; A.onTool(); } });
  addEventListener('blur', () => { P.space = false; });

  addEventListener('paste', e => {
    const tg = e.target;
    if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
    const cd = e.clipboardData; if (!cd || !S.doc) return;
    const files = [...cd.files].filter(f => /^image\//.test(f.type));
    if (files.length) { e.preventDefault(); A.importFiles(files); return; }
    const txt = cd.getData('text/plain');
    e.preventDefault();
    if (S.clip && (!txt || txt === CLIP_MARK)) pasteInternal();
    else if (txt && A.pasteText(txt)) return; // pannello della dettatura aperto: va nel suo riquadro
    else if (txt) { const [x, y] = toW(W / 2 - 100, H / 2 - 20); A.addText(txt, x, y); }
  });

  addEventListener('resize', resize);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => need(15));
  new MutationObserver(() => need(15)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  R.onImg = it => { const cur = S.byId.get(it.id); tcInval(cur ? cur.bb : it.bb); need(1); };
  resize();

  return {
    S, DEF, ACCENT, U, adaptScale, need, toW, toS, edit, commit, frameEdit, undo, redo, finish, nextZ, cloneFrames, wrapText,
    saveNow, flush, openDoc, createDoc, newDocObj, setDoc, makeThumb, docRecord,
    zoomAt, setZoom, fitRect, fitContent, contentBounds, animateTo, viewSize: () => [W, H],
    selBox, selCornersS, clearSel, deleteSel, duplicateSel, copySel, cutSel, pasteInternal, recolorSel, lockSel, unlockAll, zOrderSel, selectAll, insertItems,
    frameFromSel, addFrame, addPreset, deleteFrame, goToFrame, membersOf, darkUI, paperDark, query, frameCornersS, drawMini, abort,
    // hook impostati da ui.js
    onState() { }, onSave() { }, onDoc() { }, onView() { }, onSel() { }, onTool() { }, onPointerStart() { }, toast() { }, pasteText() { return false; },
    modalOpen: () => false, closeModal() { }, closePops() { }, setTool() { }, bumpSize() { }, renameFrame() { }, openText() { }, commitText() { },
    addText() { }, importFiles() { }, saveToFile() { }, openExport() { }, openLibrary() { }
  };
})();
