'use strict';
/* Rendering su canvas: carta, pattern, pagine, elementi */
const R = (() => {
  const FONT = '"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,Roboto,sans-serif';
  const PAPER = { white: '#ffffff', sepia: '#f3ead6', dark: '#1d2025' };
  const PAGE = { white: '#ffffff', sepia: '#fbf6ea', dark: '#262a31' };
  const paths = new WeakMap();
  const imgs = new Map();
  let onImg = () => {};
  const mctx = document.createElement('canvas').getContext('2d');

  function paperKey(doc, darkUI) {
    const p = doc.paper || 'auto';
    return p === 'auto' ? (darkUI ? 'dark' : 'white') : p;
  }
  function hexRGB(c) {
    let h = (c || '#000').replace('#', '');
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    const n = parseInt(h.slice(0, 6), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const cache = new Map();
  // inchiostro adattivo: sul foglio scuro i neutri scuri diventano chiari, i colori restano
  function adapt(c, dark) {
    if (!dark) return c;
    const k = c + '|d';
    if (cache.has(k)) return cache.get(k);
    const [r, g, b] = hexRGB(c);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const sat = mx ? (mx - mn) / mx : 0;
    let out = c;
    if (sat < 0.25 && lum < 0.45) out = lum < 0.2 ? '#eceef1' : '#c9ccd2';
    else if (lum < 0.3) {
      const m = v => Math.round(v + (255 - v) * 0.45);
      out = `rgb(${m(r)},${m(g)},${m(b)})`;
    }
    cache.set(k, out);
    return out;
  }
  function measure(text, size) {
    mctx.font = `${size}px ${FONT}`;
    const lines = String(text).split('\n');
    let w = 0;
    for (const l of lines) w = Math.max(w, mctx.measureText(l).width);
    return { w: Math.max(w, size * 0.5), h: lines.length * size * 1.3 };
  }
  function img(it) {
    let e = imgs.get(it.id);
    if (!e || e.src !== it.src) {
      const im = new Image();
      e = { src: it.src, im, ok: false, lv: null };
      im.onload = () => { e.ok = true; onImg(it); };
      im.src = it.src;
      imgs.set(it.id, e);
    }
    return e;
  }
  /* Versioni ridotte (mipmap) e versioni scure di ogni immagine, calcolate una volta sola:
     ridimensionare una pagina da 2600 px o applicarle un filtro a ogni disegno è costosissimo. */
  function imgLevel(e, px, dark) {
    if (!e.lv) {
      e.lv = [{ c: e.im, w: e.im.naturalWidth, h: e.im.naturalHeight }];
      e.dk = [];
    }
    const L = e.lv;
    while (L[L.length - 1].w / 2 >= Math.max(px, 48)) {
      const p = L[L.length - 1], w = Math.max(1, Math.round(p.w / 2)), h = Math.max(1, Math.round(p.h / 2));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p.c, 0, 0, w, h);
      L.push({ c, w, h });
    }
    let i = L.length - 1;
    while (i > 0 && L[i].w < px) i--;
    if (!dark) return L[i].c;
    if (!e.dk[i]) {
      const p = L[i], c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
      const x = c.getContext('2d'); x.filter = 'invert(0.88) hue-rotate(180deg)'; x.drawImage(p.c, 0, 0);
      e.dk[i] = c;
    }
    return e.dk[i];
  }

  function drawPaper(ctx, v, W, H, doc, dark, frames, opt = {}) {
    const key = paperKey(doc, dark);
    ctx.fillStyle = opt.pageBg ? PAGE[key] : PAPER[key];
    ctx.fillRect(0, 0, W, H);
    if (frames && !opt.pageBg) {
      ctx.save();
      ctx.fillStyle = PAGE[key];
      ctx.shadowColor = key === 'dark' ? 'rgba(0,0,0,.45)' : 'rgba(30,35,50,.13)';
      ctx.shadowBlur = 16; ctx.shadowOffsetY = 3;
      for (const f of frames) {
        const x = f.x * v.z + v.x, y = f.y * v.z + v.y, w = f.w * v.z, h = f.h * v.z;
        if (x > W || y > H || x + w < 0 || y + h < 0) continue;
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
    }
    const pat = doc.pattern || 'dots';
    if (pat === 'none' || opt.noPattern) return;
    let s = (doc.spacing || 32) * (doc.unit || 1) * v.z;
    while (s < 12) s *= 2;
    const ox = ((v.x % s) + s) % s, oy = ((v.y % s) + s) % s;
    const dk = key === 'dark';
    if (pat === 'dots') {
      ctx.fillStyle = dk ? 'rgba(255,255,255,.16)' : 'rgba(40,48,66,.24)';
      const d = Math.max(1, Math.min(2.2, s / 14));
      for (let x = ox; x < W; x += s) for (let y = oy; y < H; y += s) ctx.fillRect(x - d / 2, y - d / 2, d, d);
    } else {
      ctx.strokeStyle = dk ? 'rgba(140,170,230,.16)' : 'rgba(60,100,180,.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let y = oy; y < H; y += s) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); }
      if (pat === 'grid') for (let x = ox; x < W; x += s) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, H); }
      ctx.stroke();
    }
  }

  function drawItem(ctx, it, o) {
    const b = it.bb;
    if (it.type === 'fill') {
      let P = paths.get(it);
      if (!P) { P = G.toPath2D(it); paths.set(it, P); }
      ctx.fillStyle = adapt(it.color, o.dark);
      ctx.fill(P, 'evenodd');
      return;
    }
    if (it.type === 'stroke') {
      const col = adapt(it.color, o.dark);
      if ((b.x1 - b.x0) * o.z < 1.5 && (b.y1 - b.y0) * o.z < 1.5) {
        ctx.fillStyle = col; ctx.fillRect(b.x0, b.y0, Math.max(b.x1 - b.x0, 1 / o.z), Math.max(b.y1 - b.y0, 1 / o.z));
        return;
      }
      let P = paths.get(it);
      if (!P) { P = G.toPath2D(it); paths.set(it, P); }
      if (it.tool === 'hl') {
        ctx.save();
        if (!o.flat) { ctx.globalCompositeOperation = o.dark ? 'screen' : 'multiply'; }
        ctx.globalAlpha = o.dark ? 0.42 : 0.55;
        ctx.strokeStyle = it.color; ctx.lineWidth = it.pts[2] * 2; ctx.lineCap = it.sq ? 'butt' : 'round'; ctx.lineJoin = 'round';
        ctx.stroke(P);
        ctx.restore();
      } else if (it.cw) {
        ctx.strokeStyle = col; ctx.lineWidth = it.pts[2] * 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.stroke(P);
      } else {
        ctx.fillStyle = col; ctx.fill(P);
      }
      return;
    }
    ctx.save();
    ctx.translate(it.x + it.w / 2, it.y + it.h / 2);
    if (it.rot) ctx.rotate(it.rot);
    if (it.type === 'text') {
      ctx.font = `${it.size}px ${FONT}`;
      ctx.fillStyle = adapt(it.color, o.dark);
      ctx.textBaseline = 'top';
      String(it.text).split('\n').forEach((l, i) => ctx.fillText(l, -it.w / 2, -it.h / 2 + i * it.size * 1.3 + it.size * 0.12));
    } else if (it.type === 'image') {
      const e = img(it);
      if (e.ok) {
        const t = ctx.getTransform(), px = it.w * Math.hypot(t.a, t.b);
        ctx.drawImage(imgLevel(e, px, !!(o.dark && it.pdf)), -it.w / 2, -it.h / 2, it.w, it.h);
      } else {
        ctx.fillStyle = 'rgba(128,128,128,.15)'; ctx.fillRect(-it.w / 2, -it.h / 2, it.w, it.h);
      }
    }
    ctx.restore();
  }
  // ordine: immagini, evidenziatori (sotto l'inchiostro), poi tratti e testo
  function drawItems(ctx, list, o) {
    for (const it of list) if (it.type === 'image') drawItem(ctx, it, o);
    for (const it of list) if (it.type === 'fill') drawItem(ctx, it, o);
    for (const it of list) if (it.tool === 'hl') drawItem(ctx, it, o);
    for (const it of list) if (it.type !== 'image' && it.type !== 'fill' && it.tool !== 'hl') drawItem(ctx, it, o);
  }

  function frameLabel(f, i) { return `${i + 1}  ${f.title || 'Pagina ' + (i + 1)}${f.locked ? '  ·  bloccata' : ''}`; }
  // cornici in coordinate schermo; restituisce i rettangoli delle etichette per l'hit-test
  function drawFrames(ctx, frames, v, o) {
    const rects = [];
    ctx.font = `600 12.5px ${FONT}`;
    ctx.textBaseline = 'middle';
    frames.forEach((f, i) => {
      const x = f.x * v.z + v.x, y = f.y * v.z + v.y, w = f.w * v.z, h = f.h * v.z;
      if (x > o.W || y - 30 > o.H || x + w < 0 || y + h < 0) return;
      const sel = o.sel === f.id;
      ctx.strokeStyle = sel ? o.accent : (f.color || (o.dark ? 'rgba(200,210,225,.35)' : 'rgba(60,70,90,.28)'));
      ctx.lineWidth = sel ? 2 : (f.color ? 1.5 : 1);
      ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
      let label = w < 90 ? String(i + 1) : frameLabel(f, i);
      let tw = ctx.measureText(label).width;
      const maxw = Math.max(24, w);
      while (tw + 18 > maxw && label.length > 2) { label = label.slice(0, -2) + '…'; tw = ctx.measureText(label).width; }
      const lx = x, ly = y - 26, lw = tw + 18, lh = 21;
      ctx.fillStyle = sel ? o.accent : (f.color || (o.dark ? '#3a3f48' : '#e6e8ec'));
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx, ly, lw, lh, 6) : ctx.rect(lx, ly, lw, lh); ctx.fill();
      ctx.fillStyle = sel || f.color ? '#fff' : (o.dark ? '#e6e8ec' : '#2b2f37');
      ctx.fillText(label, lx + 9, ly + lh / 2 + 0.5);
      rects.push({ id: f.id, x: lx, y: ly, w: lw, h: lh });
    });
    return rects;
  }

  /* render di una regione del mondo (esportazione, miniature) */
  function renderRegion(rect, scale, doc, items, frames, opt = {}) {
    const W = Math.max(1, Math.round((rect.x1 - rect.x0) * scale)), H = Math.max(1, Math.round((rect.y1 - rect.y0) * scale));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const v = { x: -rect.x0 * scale, y: -rect.y0 * scale, z: scale };
    const dark = paperKey(doc, opt.darkUI) === 'dark';
    if (opt.bg !== false) drawPaper(ctx, v, W, H, doc, opt.darkUI, opt.pageBg ? null : frames, { pageBg: opt.pageBg, noPattern: opt.pattern === false });
    ctx.setTransform(scale, 0, 0, scale, v.x, v.y);
    const list = items.filter(it => it.bb.x1 >= rect.x0 && it.bb.x0 <= rect.x1 && it.bb.y1 >= rect.y0 && it.bb.y0 <= rect.y1)
      .sort((a, b) => a.z - b.z);
    drawItems(ctx, list, { dark: opt.bg === false ? false : dark, z: scale, flat: opt.bg === false });
    return c;
  }

  return { FONT, PAPER, PAGE, paperKey, adapt, measure, drawPaper, drawItem, drawItems, drawFrames, renderRegion, frameLabel, img,
    set onImg(f) { onImg = f; }, imgsLoaded: () => [...imgs.values()].every(e => e.ok) };
})();
