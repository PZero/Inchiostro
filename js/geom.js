'use strict';
/* Geometria: tratti, bounding box, hit-test, smoothing, trasformazioni, riconoscimento forme */
const G = (() => {
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const hyp = Math.hypot;

  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
    t = clamp(t, 0, 1);
    return hyp(ax + t * dx - px, ay + t * dy - py);
  }
  function segInter(a, b, c, d) {
    const d1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const d2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    const d3 = (d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0]);
    const d4 = (d[0] - c[0]) * (b[1] - c[1]) - (d[1] - c[1]) * (b[0] - c[0]);
    return d1 * d2 < 0 && d3 * d4 < 0;
  }
  // distanza tra due segmenti
  function segSeg(ax, ay, bx, by, cx, cy, dx, dy) {
    if (segInter([ax, ay], [bx, by], [cx, cy], [dx, dy])) return 0;
    return Math.min(distSeg(ax, ay, cx, cy, dx, dy), distSeg(bx, by, cx, cy, dx, dy),
      distSeg(cx, cy, ax, ay, bx, by), distSeg(dx, dy, ax, ay, bx, by));
  }

  /* --- bounding box --- */
  function corners(it) {
    const cx = it.x + it.w / 2, cy = it.y + it.h / 2, a = it.rot || 0, c = Math.cos(a), s = Math.sin(a);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
      const x = u * it.w / 2, y = v * it.h / 2;
      return [cx + x * c - y * s, cy + x * s + y * c];
    });
  }
  function itemBox(it) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    if (it.type === 'fill') {
      for (const l of it.loops) for (let i = 0; i < l.length; i += 2) {
        if (l[i] < x0) x0 = l[i]; if (l[i] > x1) x1 = l[i]; if (l[i + 1] < y0) y0 = l[i + 1]; if (l[i + 1] > y1) y1 = l[i + 1];
      }
    } else if (it.type === 'stroke') {
      const p = it.pts;
      for (let i = 0; i < p.length; i += 3) {
        const r = p[i + 2];
        if (p[i] - r < x0) x0 = p[i] - r; if (p[i] + r > x1) x1 = p[i] + r;
        if (p[i + 1] - r < y0) y0 = p[i + 1] - r; if (p[i + 1] + r > y1) y1 = p[i + 1] + r;
      }
    } else {
      for (const [x, y] of corners(it)) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return { x0, y0, x1, y1 };
  }
  const center = b => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  function union(list) {
    if (!list.length) return null;
    const u = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const b of list) {
      if (b.x0 < u.x0) u.x0 = b.x0; if (b.y0 < u.y0) u.y0 = b.y0;
      if (b.x1 > u.x1) u.x1 = b.x1; if (b.y1 > u.y1) u.y1 = b.y1;
    }
    return u;
  }

  /* --- hit test --- */
  function localPt(it, x, y) {
    const cx = it.x + it.w / 2, cy = it.y + it.h / 2, a = -(it.rot || 0), c = Math.cos(a), s = Math.sin(a);
    const dx = x - cx, dy = y - cy;
    return [dx * c - dy * s, dx * s + dy * c];
  }
  function hitItem(it, x, y, rad) {
    const b = it.bb;
    if (x < b.x0 - rad || x > b.x1 + rad || y < b.y0 - rad || y > b.y1 + rad) return false;
    if (it.type === 'fill') return inFill(it, x, y);
    if (it.type !== 'stroke') {
      const [u, v] = localPt(it, x, y);
      return Math.abs(u) <= it.w / 2 + rad && Math.abs(v) <= it.h / 2 + rad;
    }
    const p = it.pts, n = p.length / 3;
    if (n === 1) return hyp(p[0] - x, p[1] - y) <= rad + p[2];
    for (let i = 0; i < n - 1; i++) {
      const k = i * 3;
      if (distSeg(x, y, p[k], p[k + 1], p[k + 3], p[k + 4]) <= rad + Math.max(p[k + 2], p[k + 5])) return true;
    }
    return false;
  }
  // il segmento (ax,ay)-(bx,by) con raggio rad tocca l'elemento?
  function sweepHit(it, ax, ay, bx, by, rad) {
    const b = it.bb;
    if (Math.max(ax, bx) < b.x0 - rad || Math.min(ax, bx) > b.x1 + rad || Math.max(ay, by) < b.y0 - rad || Math.min(ay, by) > b.y1 + rad) return false;
    if (it.type !== 'stroke') return hitItem(it, bx, by, rad) || hitItem(it, ax, ay, rad);
    const p = it.pts, n = p.length / 3;
    if (n === 1) return distSeg(p[0], p[1], ax, ay, bx, by) <= rad + p[2];
    for (let i = 0; i < n - 1; i++) {
      const k = i * 3;
      if (segSeg(p[k], p[k + 1], p[k + 3], p[k + 4], ax, ay, bx, by) <= rad + Math.max(p[k + 2], p[k + 5])) return true;
    }
    return false;
  }
  // punto dentro un riempimento (regola pari-dispari su tutti i contorni: i buchi restano vuoti)
  function inFill(it, x, y) {
    let c = false;
    for (const l of it.loops) {
      for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) {
        const xi = l[i], yi = l[i + 1], xj = l[j], yj = l[j + 1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
      }
    }
    return c;
  }
  function inPoly(x, y, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function inLasso(it, poly) {
    if (it.type !== 'stroke') {
      const [cx, cy] = center(it.bb);
      return inPoly(cx, cy, poly);
    }
    const p = it.pts, n = p.length / 3, step = Math.max(1, Math.floor(n / 40));
    let tot = 0, ins = 0;
    for (let i = 0; i < n; i += step) { tot++; if (inPoly(p[i * 3], p[i * 3 + 1], poly)) ins++; }
    return ins / tot >= 0.5;
  }

  /* --- smoothing Catmull-Rom (pts piatti: x,y,r) --- */
  /* Catmull-Rom sui segmenti [i0, i1) — il segmento i dipende dai punti i-1..i+2 */
  function interpRange(p, i0, i1, step, o = []) {
    const n = p.length / 3, I = i => clamp(i, 0, n - 1) * 3;
    for (let i = i0; i < i1; i++) {
      const a = I(i - 1), b = I(i), c = I(i + 1), d = I(i + 2);
      const len = hyp(p[c] - p[b], p[c + 1] - p[b + 1]);
      const k = Math.max(1, Math.min(24, Math.ceil(len / step)));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t;
        const f = q => 0.5 * (2 * p[b + q] + (-p[a + q] + p[c + q]) * t + (2 * p[a + q] - 5 * p[b + q] + 4 * p[c + q] - p[d + q]) * t2 + (-p[a + q] + 3 * p[b + q] - 3 * p[c + q] + p[d + q]) * t3);
        o.push(f(0), f(1), p[b + 2] + (p[c + 2] - p[b + 2]) * t);
      }
    }
    return o;
  }
  function interp(p, step) {
    const n = p.length / 3;
    if (n < 3) return p.slice();
    const o = interpRange(p, 0, n - 1, step), l = (n - 1) * 3;
    o.push(p[l], p[l + 1], p[l + 2]);
    return o;
  }

  /* --- geometria del tratto verso un "sink" (Path2D o SVG) ---
     Tratti a spessore variabile: unione di cerchi e quadrilateri tangenti, tutti con lo stesso verso
     (fill nonzero = nessun buco). Tratti a spessore costante: polilinea. */
  function strokeGeom(it, k) {
    if (it.type === 'fill') {
      for (const l of it.loops) { k.m(l[0], l[1]); for (let i = 2; i < l.length; i += 2) k.l(l[i], l[i + 1]); k.z(); }
      return;
    }
    const p = it.pts, n = p.length / 3;
    if (it.cw || it.tool === 'hl') {
      k.m(p[0], p[1]);
      if (n === 1) k.l(p[0] + 0.01, p[1]);
      for (let i = 1; i < n; i++) k.l(p[i * 3], p[i * 3 + 1]);
      if (it.closed) k.z();
      return;
    }
    /* Cerchi solo alle estremità e nelle curve strette. Nelle curve dolci (quasi tutte, dopo
       l'interpolazione) i quadrilateri si allungano un po' e si sovrappongono: coprono la fessura
       esterna senza cerchi, che costano molto di più da rasterizzare. */
    const smooth = new Uint8Array(n);
    let px = 0, py = 0, has = false;
    for (let i = 0; i < n - 1; i++) {
      let dx = p[i * 3 + 3] - p[i * 3], dy = p[i * 3 + 4] - p[i * 3 + 1]; const L = hyp(dx, dy);
      if (L < 1e-4) { has = false; continue; }
      dx /= L; dy /= L;
      if (has && px * dx + py * dy > 0.978) smooth[i] = 1;
      px = dx; py = dy; has = true;
    }
    for (let i = 0; i < n; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], r = p[i * 3 + 2];
      if (!smooth[i]) k.c(x, y, r);
      if (i === n - 1) break;
      const x2 = p[i * 3 + 3], y2 = p[i * 3 + 4], r2 = p[i * 3 + 5];
      let dx = x2 - x, dy = y2 - y;
      const L = hyp(dx, dy);
      if (L < 1e-4) continue;
      dx /= L; dy /= L;
      const e0 = smooth[i] ? r * 0.14 : 0, e1 = smooth[i + 1] ? r2 * 0.14 : 0;
      const ax = x - dx * e0, ay = y - dy * e0, bx = x2 + dx * e1, by = y2 + dy * e1, nx = -dy, ny = dx;
      k.m(ax + nx * r, ay + ny * r); k.l(ax - nx * r, ay - ny * r);
      k.l(bx - nx * r2, by - ny * r2); k.l(bx + nx * r2, by + ny * r2); k.z();
    }
  }
  function toPath2D(it) {
    const P = new Path2D();
    strokeGeom(it, {
      m: (x, y) => P.moveTo(x, y), l: (x, y) => P.lineTo(x, y), z: () => P.closePath(),
      c: (x, y, r) => { P.moveTo(x + r, y); P.arc(x, y, r, 0, Math.PI * 2); P.closePath(); }
    });
    return P;
  }
  function toSVGPath(it) {
    const o = [], f = v => Math.round(v * 100) / 100;
    strokeGeom(it, {
      m: (x, y) => o.push('M' + f(x) + ' ' + f(y)), l: (x, y) => o.push('L' + f(x) + ' ' + f(y)), z: () => o.push('Z'),
      c: (x, y, r) => o.push(`M${f(x + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x + r)} ${f(y)}Z`)
    });
    return o.join('');
  }

  /* --- trasformazione uniforme: t = {cx,cy,s,a,dx,dy} --- */
  function xform(it, t) {
    const c = Math.cos(t.a) * t.s, sn = Math.sin(t.a) * t.s;
    const f = (x, y) => { x -= t.cx; y -= t.cy; return [x * c - y * sn + t.cx + t.dx, x * sn + y * c + t.cy + t.dy]; };
    const o = { ...it };
    if (it.type === 'fill') {
      o.loops = it.loops.map(l => { const q = new Array(l.length); for (let i = 0; i < l.length; i += 2) { const [x, y] = f(l[i], l[i + 1]); q[i] = x; q[i + 1] = y; } return q; });
    } else if (it.type === 'stroke') {
      const p = it.pts, q = new Array(p.length);
      for (let i = 0; i < p.length; i += 3) {
        const [x, y] = f(p[i], p[i + 1]);
        q[i] = x; q[i + 1] = y; q[i + 2] = p[i + 2] * t.s;
      }
      o.pts = q;
    } else {
      const [ncx, ncy] = f(it.x + it.w / 2, it.y + it.h / 2);
      o.w = it.w * t.s; o.h = it.h * t.s; o.x = ncx - o.w / 2; o.y = ncy - o.h / 2;
      o.rot = (it.rot || 0) + t.a;
      if (it.type === 'text') { o.size = it.size * t.s; if (it.maxW) o.maxW = it.maxW * t.s; } // la larghezza delle righe scala col testo
    }
    o.bb = itemBox(o);
    return o;
  }
  const IDT = { cx: 0, cy: 0, s: 1, a: 0, dx: 0, dy: 0 };

  /* --- riconoscimento forme --- */
  function rdp(pts, eps) {
    if (pts.length < 3) return pts.slice();
    let md = 0, mi = 0;
    const [a, b] = [pts[0], pts[pts.length - 1]];
    for (let i = 1; i < pts.length - 1; i++) {
      const d = distSeg(pts[i][0], pts[i][1], a[0], a[1], b[0], b[1]);
      if (d > md) { md = d; mi = i; }
    }
    if (md <= eps) return [a, b];
    const l = rdp(pts.slice(0, mi + 1), eps), r = rdp(pts.slice(mi), eps);
    return l.slice(0, -1).concat(r);
  }
  function pruneCollinear(poly) {
    let ch = true;
    while (ch && poly.length > 3) {
      ch = false;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[(i + poly.length - 1) % poly.length], b = poly[i], c = poly[(i + 1) % poly.length];
        const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
        const cr = Math.abs(ux * vy - uy * vx) / (hyp(ux, uy) * hyp(vx, vy) || 1);
        if (cr < 0.34 && ux * vx + uy * vy > 0) { poly.splice(i, 1); ch = true; break; }
      }
    }
    return poly;
  }
  function recognize(flat, allowClosed = true) {
    const n = flat.length / 3;
    if (n < 4) return null;
    const P = [];
    for (let i = 0; i < n; i++) P.push([flat[i * 3], flat[i * 3 + 1]]);
    let len = 0;
    const cum = [0];
    for (let i = 1; i < n; i++) { len += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); cum.push(len); }
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const diag = hyp(x1 - x0, y1 - y0);
    if (diag < 10) return null;
    const s = P[0], e = P[n - 1], se = hyp(e[0] - s[0], e[1] - s[1]);
    if (se / len > 0.94) return { kind: 'line', pts: [s, e] };
    // freccia: tratto dritto fino alla punta, poi un ritorno breve
    let ti = 0, td = 0;
    P.forEach((p, i) => { const d = hyp(p[0] - s[0], p[1] - s[1]); if (d > td) { td = d; ti = i; } });
    if (ti > 2 && ti < n - 2 && td / cum[ti] > 0.92) {
      const rest = len - cum[ti];
      if (rest > td * 0.08 && rest < td * 0.7) {
        const tip = P[ti], ang = Math.atan2(tip[1] - s[1], tip[0] - s[0]);
        const h = clamp(rest * 0.55, 10, td * 0.35), w = 0.47;
        const l = [tip[0] - h * Math.cos(ang - w), tip[1] - h * Math.sin(ang - w)];
        const r = [tip[0] - h * Math.cos(ang + w), tip[1] - h * Math.sin(ang + w)];
        return { kind: 'arrow', pts: [s, tip, l, tip, r] };
      }
    }
    if (!allowClosed || se > Math.max(len * 0.2, 14)) return null;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
    if (rx < 4 || ry < 4) return null;
    let err = 0;
    for (const p of P) err += Math.abs(hyp((p[0] - cx) / rx, (p[1] - cy) / ry) - 1);
    err /= n;
    const ellipse = () => {
      let a = rx, b = ry;
      if (Math.abs(rx - ry) / Math.max(rx, ry) < 0.14) a = b = (rx + ry) / 2;
      const o = [];
      for (let i = 0; i <= 72; i++) { const t = i / 72 * Math.PI * 2; o.push([cx + a * Math.cos(t), cy + b * Math.sin(t)]); }
      return { kind: a === b ? 'circle' : 'ellipse', pts: o, closed: true };
    };
    if (err < 0.07) return ellipse();
    const poly = pruneCollinear(rdp(P.concat([P[0]]), diag * 0.07).slice(0, -1));
    if (poly.length === 3) return { kind: 'triangle', pts: poly.concat([poly[0]]), closed: true };
    if (poly.length === 4) {
      const axis = poly.every((p, i) => {
        const q = poly[(i + 1) % 4], a = Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0])) % (Math.PI / 2);
        return Math.min(a, Math.PI / 2 - a) < 0.22;
      });
      const pts = axis ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]] : poly.concat([poly[0]]);
      return { kind: 'rect', pts, closed: true };
    }
    if (err < 0.16) return ellipse();
    return null;
  }

  return { uid, clamp, inFill, distSeg, corners, itemBox, center, union, hitItem, sweepHit, inPoly, inLasso, interp, interpRange, toPath2D, toSVGPath, xform, IDT, recognize };
})();
