'use strict';
/* UI: strumenti, preferiti, popover, selezione, pagine, libreria, import/export, impostazioni, PWA, avvio */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const S = A.S;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (id, cls = '') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
  const IN_FRAME = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  let DL = null;
  try { if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(d => { DL = d; }).catch(() => { }); } catch (_) { }

  const TOOLS = [
    { id: 'pen', name: 'Penna', key: '1' }, { id: 'marker', name: 'Pennarello calligrafico', key: '2' },
    { id: 'hl', name: 'Evidenziatore', key: '3' }, { id: 'eraser', name: 'Gomma', key: '4' },
    { id: 'lasso', name: 'Selezione a lazo', key: '5' }, { id: 'text', name: 'Testo', key: '6' }, { id: 'frame', name: 'Cornice / Pagina', key: '7' }, { id: 'fill', name: 'Secchiello (riempimento)', key: '8' }
  ];
  const INK = ['#1c1d21', '#5f6672', '#2b59c3', '#1b8fb0', '#1f8a4c', '#7b9a1e', '#d03b30', '#e0731c', '#c2187a', '#6b3fb5', '#8a5a3b', '#ffffff'];
  const HLC = ['#ffe14d', '#ffb347', '#ff8fb1', '#b892ff', '#7fc8ff', '#86e39a'];
  const FILLC = ['#7fc8ff', '#86e39a', '#ffe14d', '#ffb347', '#ff8fb1', '#b892ff', '#d5d9e0', '#2b59c3', '#1f8a4c', '#d03b30', '#1c1d21', '#ffffff'];
  const FRAMEC = [null, '#2f5bea', '#1f8a4c', '#e0731c', '#d03b30', '#6b3fb5'];
  const SIZE = { pen: [1, 24], marker: [2, 40], hl: [6, 60], eraser: [6, 90], text: [10, 120] };
  const PRESETS = [['A4 verticale', 794, 1123], ['A4 orizzontale', 1123, 794], ['Slide 16:9', 1280, 720], ['Quadrato', 1000, 1000]];

  /* ---------- toast ---------- */
  let toastT = 0;
  A.toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); };

  /* ---------- barra strumenti ---------- */
  const tools = $('#tools');
  function buildTools() {
    tools.innerHTML = TOOLS.map(t => `<button class="ib tool" data-tool="${t.id}" title="${t.name} (${t.key})">${ic(t.id === 'hl' ? 'hl' : t.id)}<i class="dot" hidden></i></button>`).join('')
      + `<i class="sep"></i><button class="ib" id="bImg" title="Inserisci immagine o PDF">${ic('image')}</button><button class="ib" id="bDict" title="Dettatura: tocca per iniziare, tocca di nuovo per fermare (o tieni premuti Ctrl+Shift). Tieni premuto il pulsante per il pannello">${ic('mic')}</button><button class="ib" id="bVoice" title="Note vocali: registra i tuoi pensieri e riascoltali">${ic('rec')}</button>`
      + `<i class="sep"></i><div id="sizes" class="sizes keep"></div>`
      + `<i class="sep"></i><div id="favs" style="display:contents"></div>`
      + `<i class="sep"></i><button class="ib keep" id="bCollapse" title="Riduci la barra (modalità focus)">${ic('chev')}</button>`
      + `<span class="ver keep" title="Versione dell'app in uso">${(self.APP_VERSION || '?').replace('inchiostro-', '')}</span>`;
    tools.querySelectorAll('.tool').forEach(b => b.addEventListener('click', () => {
      const t = b.dataset.tool;
      if (S.tool === t && !tools.classList.contains('collapsed')) togglePop('tool', b); else { setTool(t); if (t === 'frame') openToolPop(b); }
    }));
    $('#bImg').onclick = () => $('#fImg').click();
    $('#bDict').onclick = () => window.D && D.toggleListen();
    $('#bVoice').onclick = () => window.V && V.toggle();
    $('#bCollapse').onclick = () => { S.set.collapsed = !S.set.collapsed; saveSettings(); applyDock(); };
    renderFavs();
  }
  function setTool(t) {
    if (S.textEd) commitText();
    S.tool = t; closePops();
    if (t !== 'lasso' && S.sel.size && t !== 'eraser') { /* la selezione resta finché non si tocca altrove */ }
    if (t !== 'frame' && S.selFrame) { S.selFrame = null; onSel(); }
    onTool(); A.need(5);
  }
  A.setTool = setTool;
  function onTool() {
    tools.querySelectorAll('.tool').forEach(b => {
      const t = b.dataset.tool, on = t === S.tool, o = S.opts[t], dot = b.querySelector('.dot');
      b.classList.toggle('on', on);
      b.classList.toggle('keep', on);
      if (o && o.color) { dot.hidden = false; dot.style.background = o.color; } else dot.hidden = true;
    });
    const cur = { pen: 'crosshair', marker: 'crosshair', hl: 'crosshair', eraser: 'none', lasso: 'crosshair', text: 'text', frame: 'crosshair', fill: 'cell' };
    $('#stage').style.cursor = cur[S.tool] || '';
    renderFavs(); renderSizes();
  }
  A.onTool = onTool;
  function applyDock() {
    tools.dataset.dock = S.set.dock;
    tools.classList.toggle('collapsed', !!S.set.collapsed);
    $('#mini').hidden = !S.set.mini;
    $('#zMap').classList.toggle('on', !!S.set.mini);
    if (S.set.mini) A.drawMini();
  }

  /* spessori rapidi: tre misure sempre visibili per lo strumento attivo */
  const QS = { pen: [2, 4, 8], marker: [6, 10, 18], hl: [12, 20, 34], eraser: [12, 24, 48], text: [16, 24, 40] };
  function renderSizes() {
    const box = $('#sizes'); if (!box) return;
    const q = QS[S.tool], o = S.opts[S.tool];
    box.hidden = !q;
    if (!q) return;
    const col = S.tool === 'eraser' ? 'transparent' : esc(o.color);
    box.innerHTML = q.map((v, i) => {
      const d = S.tool === 'text' ? 0 : Math.round(5 + i * 5.5);
      const inner = S.tool === 'text' ? `<b style="font-size:${11 + i * 4}px">A</b>` : `<i style="width:${d}px;height:${d}px;background:${col};${S.tool === 'eraser' ? 'border:1.5px solid currentColor' : ''}${S.tool === 'hl' ? ';border-radius:3px;opacity:.75' : ''}"></i>`;
      return `<button class="qs${o.size === v ? ' on' : ''}" data-v="${v}" title="${['Sottile', 'Medio', 'Spesso'][i]} (${v})">${inner}</button>`;
    }).join('') + `<button class="qs more" title="Altri spessori e colori">${ic('more')}</button>`;
    box.querySelectorAll('.qs[data-v]').forEach(b => b.onclick = () => { o.size = +b.dataset.v; saveSettings(); renderSizes(); renderFavs(); });
    box.querySelector('.more').onclick = e => openToolPop(e.currentTarget);
  }

  /* preferiti rapidi */
  function renderFavs() {
    const box = $('#favs'); if (!box) return;
    box.innerHTML = S.favs.map((f, i) => {
      const o = S.opts[f.tool] || {}, on = S.tool === f.tool && o.color === f.color;
      const d = 16;
      const shape = f.tool === 'hl' ? `class="hl" style="width:24px;height:12px;background:${esc(f.color)}"` : `class="${f.tool === 'marker' ? 'mk' : ''}" style="width:${d}px;height:${d}px;background:${esc(f.color)}"`;
      return `<button class="fav${on ? ' on' : ''}" data-i="${i}" title="Preferito ${i + 1}: ${esc(TOOLS.find(t => t.id === f.tool)?.name)} · cambia solo il colore, lo spessore resta · tieni premuto per salvare il colore attuale"><i ${shape}></i></button>`;
    }).join('');
    box.querySelectorAll('.fav').forEach(b => {
      const i = +b.dataset.i;
      let lp = 0, long = false;
      b.addEventListener('pointerdown', () => { long = false; lp = setTimeout(() => { long = true; saveFav(i); }, 550); });
      b.addEventListener('pointerup', () => clearTimeout(lp));
      b.addEventListener('pointerleave', () => clearTimeout(lp));
      b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(lp); if (!long) saveFav(i); long = true; });
      b.addEventListener('click', () => { if (long) return; const f = S.favs[i]; S.opts[f.tool].color = f.color; setTool(f.tool); renderSizes(); saveSettings(); });
    });
  }
  function saveFav(i) {
    const o = S.opts[S.tool];
    if (!o || !o.color) { A.toast('Scegli prima penna, pennarello o evidenziatore'); return; }
    S.favs[i] = { tool: S.tool, color: o.color };
    saveSettings(); renderFavs(); A.toast(`Preferito ${i + 1} aggiornato`);
  }

  /* ---------- popover ---------- */
  const pop = $('#pop');
  let popKind = null;
  function closePops() { pop.hidden = true; popKind = null; }
  A.closePops = closePops;
  function placePop(anchor, prefer) {
    pop.hidden = false;
    const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, W = innerWidth, H = innerHeight;
    let x, y;
    const side = prefer || (tools.contains(anchor) ? { left: 'right', right: 'left', top: 'below', bottom: 'above' }[S.set.dock] : 'below');
    if (innerWidth <= 640 && tools.contains(anchor)) { x = r.left + r.width / 2 - pw / 2; y = r.top - ph - 10; }
    else if (side === 'right') { x = r.right + 10; y = r.top + r.height / 2 - ph / 2; }
    else if (side === 'left') { x = r.left - pw - 10; y = r.top + r.height / 2 - ph / 2; }
    else if (side === 'above') { x = r.left + r.width / 2 - pw / 2; y = r.top - ph - 10; }
    else { x = r.left + r.width / 2 - pw / 2; y = r.bottom + 10; }
    pop.style.left = Math.max(10, Math.min(W - pw - 10, x)) + 'px';
    pop.style.top = Math.max(10, Math.min(H - ph - 10, y)) + 'px';
  }
  function togglePop(kind, anchor) { if (popKind === kind && !pop.hidden) { closePops(); return; } if (kind === 'tool') openToolPop(anchor); }
  function swatches(list, cur, custom = true) {
    return `<div class="sw">${list.map(c => `<button data-c="${c}" title="${c}" class="${c === cur ? 'on' : ''}" style="background:${c}"></button>`).join('')}${custom ? `<label title="Colore personalizzato"><input type="color" value="${esc(cur || '#000000')}"></label>` : ''}</div>`;
  }
  function bindSwatches(root, fn) {
    root.querySelectorAll('.sw button').forEach(b => b.onclick = () => { fn(b.dataset.c); root.querySelectorAll('.sw button').forEach(x => x.classList.toggle('on', x === b)); });
    const ci = root.querySelector('.sw input'); if (ci) ci.oninput = () => fn(ci.value);
  }
  function seg(name, opts, cur) { return `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`; }
  function bindSeg(root, fn) {
    root.querySelectorAll('.seg').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => {
      sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fn(sg.dataset.seg, b.dataset.v);
    }));
  }
  function openToolPop(anchor) {
    const t = S.tool, o = S.opts[t];
    let h = '';
    if (t === 'pen' || t === 'marker' || t === 'text' || t === 'hl') {
      h += `<h3>Colore</h3>${swatches(t === 'hl' ? HLC : INK, o.color)}`;
      h += `<h3>${t === 'text' ? 'Dimensione' : 'Spessore'}</h3><div class="range"><input type="range" id="pSize" min="${SIZE[t][0]}" max="${SIZE[t][1]}" step="${t === 'pen' ? 0.5 : 1}" value="${o.size}"><span class="pv" id="pPv"></span></div>`;
    }
    if (t === 'pen') h += `<h3>Curva di pressione</h3>${seg('curve', [['soft', 'Morbida'], ['linear', 'Lineare'], ['firm', 'Rigida']], S.set.curve)}`;
    if (t === 'marker') h += `<p class="hint">Punta calligrafica a 45°: lo spessore cambia con la direzione e con l'inclinazione della penna.</p>`;
    if (t === 'hl') h += `<label class="tog"><span>Linee perfettamente dritte</span><input type="checkbox" id="pStraight" ${o.straight ? 'checked' : ''}></label><p class="hint">Si posiziona sotto l'inchiostro senza coprire il testo.</p>`;
    if (t === 'eraser') {
      h += `<h3>Modalità</h3>${seg('emode', [['stroke', 'Tratto intero'], ['point', 'Precisione']], o.mode)}`;
      h += `<h3>Dimensione</h3><div class="range"><input type="range" id="pSize" min="${SIZE.eraser[0]}" max="${SIZE.eraser[1]}" value="${o.size}"><span class="pv" id="pPv"></span></div>`;
    }
    if (t === 'lasso') h += `<p class="hint" style="margin-top:0">Traccia un'area per selezionare; tocca un elemento per selezionarlo da solo. Poi sposta, ruota (maniglia in alto), ridimensiona (angoli) o crea una pagina.</p><div class="btns" style="margin-top:12px"><button class="btn" id="pAll">Seleziona tutto</button><button class="btn" id="pUnlock">Sblocca sfondi</button></div>`;
    if (t === 'fill') {
      h += `<h3>Colore di riempimento</h3>${swatches(FILLC, o.color)}`;
      h += `<h3>Tolleranza ai buchi del contorno</h3>${seg('gap', [['2', 'Piccola'], ['5', 'Media'], ['10', 'Ampia']], String(o.gap))}`;
      h += `<p class="hint">Tocca dentro una forma chiusa per riempirla; tocca un riempimento esistente per cambiarne il colore. Il colore sta sotto l’inchiostro. Se il contorno ha un piccolo buco, aumenta la tolleranza.</p>`;
    }
    if (t === 'text') h += `<p class="hint">Tocca il foglio per scrivere; tocca un testo esistente per modificarlo.</p>`;
    if (t === 'frame') h += `<h3>Formati</h3><div class="btns">${PRESETS.map((p, i) => `<button class="btn" data-pre="${i}">${p[0]}</button>`).join('')}</div><p class="hint">Oppure trascina sul foglio per disegnare una cornice libera. Tutto ciò che c'è dentro si sposta con lei.</p>`;
    pop.innerHTML = h; popKind = 'tool';
    const pv = () => {
      const e = pop.querySelector('#pPv'); if (!e) return;
      const s = Math.max(2, Math.min(40, o.size * S.view.z * A.U()));
      e.innerHTML = t === 'text' ? `<b style="font-size:${Math.min(28, o.size * 0.7)}px;color:${esc(o.color)}">Aa</b>` : `<i style="width:${s}px;height:${s}px;background:${t === 'eraser' ? 'transparent' : esc(o.color)};${t === 'eraser' ? 'border:1.5px solid var(--muted)' : ''};${t === 'hl' ? 'border-radius:3px;opacity:.7' : ''}"></i>`;
    };
    bindSwatches(pop, c => { o.color = c; pv(); onTool(); saveSettings(); });
    const sz = pop.querySelector('#pSize'); if (sz) sz.oninput = () => { o.size = +sz.value; pv(); renderFavs(); renderSizes(); saveSettings(); A.need(4); };
    bindSeg(pop, (k, v) => { if (k === 'curve') S.set.curve = v; if (k === 'emode') o.mode = v; if (k === 'gap') o.gap = +v; saveSettings(); });
    const st = pop.querySelector('#pStraight'); if (st) st.onchange = () => { o.straight = st.checked; saveSettings(); };
    pop.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { const p = PRESETS[+b.dataset.pre]; A.addPreset(p[1], p[2]); closePops(); });
    const pa = pop.querySelector('#pAll'); if (pa) pa.onclick = () => { A.selectAll(); closePops(); };
    const pu = pop.querySelector('#pUnlock'); if (pu) pu.onclick = () => { A.unlockAll(); closePops(); };
    pv();
    placePop(anchor);
  }
  A.bumpSize = d => { const o = S.opts[S.tool]; if (!o || !o.size) return; const [a, b] = SIZE[S.tool]; o.size = Math.max(a, Math.min(b, o.size + d * (o.size < 6 ? 0.5 : 2))); A.toast(`Spessore ${o.size}`); renderFavs(); renderSizes(); saveSettings(); };
  A.onPointerStart = () => { if (!pop.hidden) closePops(); };

  /* carta e pattern */
  $('#bPaper').onclick = () => {
    if (popKind === 'paper' && !pop.hidden) return closePops();
    const d = S.doc;
    const papers = [['auto', 'Automatica', 'linear-gradient(135deg,#fff 50%,#1d2025 50%)'], ['white', 'Bianca', '#fff'], ['sepia', 'Avorio', R.PAPER.sepia], ['dark', 'Scura', R.PAPER.dark]];
    pop.innerHTML = `<h3>Carta</h3><div class="paperpick" data-k="paper">${papers.map(([v, l, bg]) => `<button data-v="${v}" class="${(d.paper || 'auto') === v ? 'on' : ''}"><i style="background:${bg}"></i>${l}</button>`).join('')}</div>
      <h3>Pattern</h3>${seg('pattern', [['none', 'Vuoto'], ['dots', 'Puntini'], ['grid', 'Quadretti'], ['lines', 'Righe']], d.pattern || 'dots')}
      <h3>Spaziatura</h3><div class="range"><input type="range" id="pSp" min="12" max="80" step="2" value="${d.spacing || 32}"><span class="pv" id="pSpv">${d.spacing || 32}</span></div>
      <p class="hint">«Automatica» segue il tema chiaro/scuro di Windows. Sulla carta scura l'inchiostro nero diventa chiaro.</p>`;
    popKind = 'paper';
    pop.querySelectorAll('.paperpick button').forEach(b => b.onclick = () => { d.paper = b.dataset.v; pop.querySelectorAll('.paperpick button').forEach(x => x.classList.toggle('on', x === b)); docChanged(); });
    bindSeg(pop, (k, v) => { d[k] = v; docChanged(); });
    const sp = pop.querySelector('#pSp'); sp.oninput = () => { d.spacing = +sp.value; pop.querySelector('#pSpv').textContent = sp.value; docChanged(); };
    placePop($('#bPaper'), 'below');
  };
  function docChanged() { A.need(15); Store.putDoc(A.docRecord()).catch(() => { }); }

  /* ---------- barra superiore ---------- */
  const title = $('#docTitle');
  title.addEventListener('change', () => { S.doc.title = title.value.trim() || 'Senza titolo'; title.value = S.doc.title; docChanged(); });
  title.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') title.blur(); });
  $('#bUndo').onclick = () => A.undo();
  $('#bRedo').onclick = () => A.redo();
  $('#bHome').onclick = () => openLibrary();
  $('#bExport').onclick = () => openExport();
  $('#bSettings').onclick = () => openSettings();
  $('#bPages').onclick = () => togglePages();
  $('#zIn').onclick = () => A.setZoom(S.view.z * 1.25);
  $('#zOut').onclick = () => A.setZoom(S.view.z / 1.25);
  $('#zLabel').onclick = () => A.setZoom(1 / A.U());
  $('#zFit').onclick = () => A.fitContent();
  $('#zMap').onclick = () => { S.set.mini = !S.set.mini; saveSettings(); applyDock(); };
  A.onSave = st => { const d = $('#saveDot'); d.className = st === 'ok' ? '' : st; d.title = st === 'ok' ? (Store.persistent ? 'Salvato su questo dispositivo' : 'Salvato solo in memoria: usa Esporta › Backup') : st === 'err' ? 'Errore di salvataggio' : 'Salvataggio…'; };
  A.onState = () => {
    $('#bUndo').disabled = !S.undo.length; $('#bRedo').disabled = !S.redo.length;
    $('#pageCount').textContent = S.frames.length || '';
    if (!$('#pages').hidden) schedulePages();
  };
  A.onDoc = () => { title.value = S.doc.title; closePops(); hideText(); onSel(); A.onState(); if (!$('#pages').hidden) renderPages(); };
  A.onView = () => { { const d = S.view.z * A.U() * 100; $('#zLabel').textContent = (d < 10 ? d.toFixed(1) : Math.round(d)) + '%'; } placeSelbar(); if (S.textEd) placeText(); };

  /* ---------- barra di selezione ---------- */
  const selbar = $('#selbar');
  function onSel(transforming) {
    if (transforming) { selbar.hidden = true; return; }
    const n = S.sel.size, f = S.frames.find(x => x.id === S.selFrame);
    if (n) {
      selbar.innerHTML = `<span class="lbl">${n} ${n === 1 ? 'elemento' : 'elementi'}</span>
        <button class="ib sm" data-a="color" title="Colore">${ic('drop')}</button>
        <button class="ib sm" data-a="dup" title="Duplica (Ctrl+D)">${ic('dup')}</button>
        <button class="ib sm" data-a="copy" title="Copia (Ctrl+C)">${ic('copy')}</button>
        <button class="ib sm" data-a="cut" title="Taglia (Ctrl+X)">${ic('cut')}</button>
        <button class="ib sm" data-a="front" title="Porta in primo piano">${ic('front')}</button>
        <button class="ib sm" data-a="back" title="Porta sullo sfondo">${ic('back')}</button>
        <button class="ib sm" data-a="lock" title="Blocca come sfondo (non selezionabile né cancellabile)">${ic('lock')}</button>
        <button class="ib sm" data-a="del" title="Elimina (Canc)">${ic('trash')}</button>
        <i class="vsep"></i><button class="btn" data-a="page" title="Raggruppa in una pagina (G)">${ic('frame')}Crea pagina</button>
        ${[...S.sel].some(id => { const i = S.byId.get(id); return i && i.type === 'stroke' && i.tool !== 'hl'; }) ? `<button class="btn" data-a="ocr" title="Converti la scrittura a mano in testo (offline)">${ic('text')}In testo</button>` : ''}`;
    } else if (f) {
      selbar.innerHTML = `<span class="lbl">Pagina ${S.frames.indexOf(f) + 1}</span>
        <button class="ib sm" data-a="frename" title="Rinomina (doppio tocco sull'etichetta)">${ic('edit')}</button>
        <button class="ib sm" data-a="fcolor" title="Colore cornice">${ic('drop')}</button>
        <button class="ib sm" data-a="flock" title="${f.locked ? 'Sblocca pagina' : 'Blocca pagina'}">${ic(f.locked ? 'unlock' : 'lock')}</button>
        <button class="ib sm" data-a="fgo" title="Inquadra">${ic('fit')}</button>
        <button class="ib sm" data-a="fexp" title="Esporta questa pagina">${ic('export')}</button>
        <button class="ib sm" data-a="fdel" title="Elimina cornice">${ic('trash')}</button>`;
    } else { selbar.hidden = true; return; }
    selbar.hidden = false;
    selbar.querySelectorAll('[data-a]').forEach(b => b.onclick = () => selAction(b.dataset.a, b));
    placeSelbar();
  }
  A.onSel = onSel;
  function placeSelbar() {
    if (selbar.hidden) return;
    let r;
    if (S.sel.size) { const cs = A.selCornersS(); if (!cs) return; const xs = cs.map(c => c[0]), ys = cs.map(c => c[1]); r = { x0: Math.min(...xs), y0: Math.min(...ys) - 34, x1: Math.max(...xs), y1: Math.max(...ys) }; }
    else { const f = S.frames.find(x => x.id === S.selFrame); if (!f) return; const [x0, y0] = A.toS(f.x, f.y), [x1, y1] = A.toS(f.x + f.w, f.y + f.h); r = { x0, y0: y0 - 28, x1, y1 }; }
    const w = selbar.offsetWidth, h = selbar.offsetHeight;
    let x = (r.x0 + r.x1) / 2 - w / 2, y = r.y0 - h - 12;
    if (y < 66) y = r.y1 + 14;
    if (y + h > innerHeight - 8) y = Math.max(66, Math.min(innerHeight - h - 70, (r.y0 + r.y1) / 2));
    const tr = tools.getBoundingClientRect();
    let lo = 8, hi = innerWidth - w - 8;
    if (innerWidth > 640 && S.set.dock === 'left') lo = Math.max(lo, tr.right + 8);
    if (innerWidth > 640 && S.set.dock === 'right') hi = Math.min(hi, tr.left - w - 8);
    selbar.style.left = Math.max(lo, Math.min(hi, x)) + 'px';
    selbar.style.top = y + 'px';
  }
  function selAction(a, btn) {
    const f = S.frames.find(x => x.id === S.selFrame);
    switch (a) {
      case 'color': {
        pop.innerHTML = `<h3>Colore della selezione</h3>${swatches(INK.concat(HLC.slice(0, 0)), null)}`;
        popKind = 'selcolor';
        bindSwatches(pop, c => { A.recolorSel(c); });
        placePop(btn, 'below'); break;
      }
      case 'dup': A.duplicateSel(); break;
      case 'copy': A.copySel(); A.toast('Copiato'); break;
      case 'cut': A.cutSel(); break;
      case 'front': A.zOrderSel(true); break;
      case 'back': A.zOrderSel(false); break;
      case 'lock': A.lockSel(); break;
      case 'del': A.deleteSel(); break;
      case 'page': A.frameFromSel(); break;
      case 'ocr': convertSel(); break;
      case 'frename': renameFrame(f.id); break;
      case 'fcolor': {
        pop.innerHTML = `<h3>Colore cornice</h3><div class="sw">${FRAMEC.map(c => `<button data-c="${c || ''}" style="background:${c || 'repeating-linear-gradient(45deg,#ddd 0 4px,#fff 4px 8px)'}" title="${c ? c : 'Neutro'}" class="${(f.color || null) === c ? 'on' : ''}"></button>`).join('')}</div>`;
        popKind = 'fcolor';
        pop.querySelectorAll('.sw button').forEach(b => b.onclick = () => { A.frameEdit(() => { f.color = b.dataset.c || null; }); closePops(); });
        placePop(btn, 'below'); break;
      }
      case 'flock': A.frameEdit(() => { f.locked = !f.locked; }); onSel(); A.toast(f.locked ? 'Pagina bloccata' : 'Pagina sbloccata'); break;
      case 'fgo': A.goToFrame(f.id); break;
      case 'fexp': openExport(f.id); break;
      case 'fdel': confirmBox('Eliminare la cornice?', 'Puoi eliminare solo la cornice (gli appunti restano sul foglio) oppure anche tutto il suo contenuto.', [['Solo cornice', () => A.deleteFrame(f.id, false)], ['Con contenuto', () => A.deleteFrame(f.id, true), 'danger']]); break;
    }
  }
  function renameFrame(id) {
    const f = S.frames.find(x => x.id === id); if (!f) return;
    const i = S.frames.indexOf(f);
    ask('Rinomina pagina', [{ k: 'title', label: `Titolo della pagina ${i + 1}`, v: f.title || `Pagina ${i + 1}` }], v => { A.frameEdit(() => { f.title = v.title.trim(); }); onSel(); });
  }
  A.renameFrame = renameFrame;

  /* ---------- testo ---------- */
  const ted = $('#textEd');
  function openText(it, wx, wy) {
    if (S.textEd) commitText();
    if (!it) A.adaptScale();
    const o = S.opts.text, ts = o.size * A.U();
    // testo con larghezza fissa (dettatura, maniglie laterali): si modifica il testo continuo,
    // le righe vanno a capo da sole e si ricalcolano alla fine
    const wrapW = it && it.maxW && !it.rot ? it.maxW : 0;
    S.textEd = it ? { it, x: it.x, y: it.y, size: it.size, color: it.color, wrapW } : { it: null, x: wx, y: wy - ts * 0.6, size: ts, color: o.color };
    ted.value = it ? (wrapW ? flowSrc(it) : it.text) : '';
    ted.classList.toggle('wrap', !!wrapW);
    if (it) A.edit([{ id: it.id, a: null }]); // nascosto durante la modifica (ripristinato al commit)
    ted.hidden = false; placeText();
    setTimeout(() => ted.focus(), 0);
  }
  function placeText() {
    const t = S.textEd; if (!t) return;
    const [sx, sy] = A.toS(t.x, t.y), z = S.view.z;
    const m = R.measure(t.wrapW ? A.wrapText(ted.value || ' ', t.size, t.wrapW) || ' ' : ted.value || ' ', t.size);
    const w = t.wrapW ? Math.max(m.w, t.wrapW) + t.size * 0.5 : m.w + t.size;
    Object.assign(ted.style, { left: sx + 'px', top: sy + 'px', fontSize: t.size * z + 'px', color: R.adapt(t.color, A.paperDark()), width: w * z + 'px', height: (m.h + (t.wrapW ? t.size * 1.3 : 0)) * z + 'px' });
  }
  // testo continuo di un testo a capo automatico: quello dettato se il testo non è stato cambiato a mano
  function flowSrc(it) {
    const flat = s => String(s).replace(/\s+/g, ' ').trim();
    return it.raw && flat(it.raw) === flat(it.text) ? it.raw : String(it.text || '').replace(/[ \t]*\n[ \t]*/g, ' ');
  }
  A.flowSrc = flowSrc;
  function commitText() {
    const t = S.textEd; if (!t) return;
    S.textEd = null;
    const src = ted.value.replace(/\s+$/, '');
    hideText();
    if (t.it) { A.undo(); S.redo.length = 0; }
    if (!src) { if (t.it) A.edit([{ id: t.it.id, a: null }]); return; }
    const txt = t.wrapW ? A.wrapText(src, t.size, t.wrapW) : src;
    const m = R.measure(txt, t.size);
    const base = t.it ? { ...t.it } : { id: G.uid(), type: 'text', z: A.nextZ(), rot: 0, color: t.color, size: t.size };
    if (t.it && t.it.text === txt) return;
    const cx = base.x !== undefined ? base.x + base.w / 2 : null;
    Object.assign(base, { text: txt, w: m.w, h: m.h, x: t.x, y: t.y });
    if (t.wrapW) base.raw = src;
    if (t.it && t.it.rot) { base.x = cx - m.w / 2; base.y = t.it.y + t.it.h / 2 - m.h / 2; }
    A.edit([{ id: base.id, a: A.finish(base) }]);
  }
  function hideText() { ted.hidden = true; ted.blur(); }
  ted.addEventListener('input', placeText);
  ted.addEventListener('blur', () => setTimeout(() => { if (S.textEd && document.activeElement !== ted) commitText(); }, 0));
  ted.addEventListener('keydown', e => { if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); commitText(); } e.stopPropagation(); });
  A.openText = openText; A.commitText = commitText;
  A.addText = (txt, x, y) => {
    const o = S.opts.text, ts = o.size * A.U(), m = R.measure(txt, ts);
    A.insertItems([{ type: 'text', text: txt, size: ts, color: o.color, x, y, w: m.w, h: m.h, rot: 0 }]);
  };

  /* ---------- pannello pagine ---------- */
  const pages = $('#pages');
  $('#pPresets').innerHTML = PRESETS.map((p, i) => `<button data-pre="${i}">+ ${p[0]}</button>`).join('');
  $('#pPresets').querySelectorAll('button').forEach(b => b.onclick = () => { const p = PRESETS[+b.dataset.pre]; A.addPreset(p[1], p[2]); });
  $('#pClose').onclick = () => togglePages(false);
  function togglePages(show) {
    const v = show === undefined ? pages.hidden : show;
    pages.hidden = !v; $('#bPages').classList.toggle('on', v);
    $('#mini').style.visibility = v ? 'hidden' : '';
    if (v) renderPages();
  }
  let pagesT = 0;
  const schedulePages = () => { clearTimeout(pagesT); pagesT = setTimeout(renderPages, 350); };
  const thumbCache = new Map();
  function frameThumb(f) {
    const ids = A.membersOf(f), key = f.x + ',' + f.y + ',' + f.w + ',' + f.h + ',' + [...ids].map(id => S.byId.get(id)).map(i => i.id + i.z + i.bb.x0 + i.bb.y1).join('|') + S.doc.paper;
    const c = thumbCache.get(f.id);
    if (c && c.key === key) return c.url;
    const sc = Math.min(184 / f.w, 136 / f.h);
    const url = R.renderRegion({ x0: f.x, y0: f.y, x1: f.x + f.w, y1: f.y + f.h }, sc, S.doc, [...ids].map(i => S.byId.get(i)), [], { pageBg: true, pattern: false, darkUI: false }).toDataURL('image/png');
    thumbCache.set(f.id, { key, url });
    return url;
  }
  function renderPages() {
    const L = $('#pList');
    if (!S.frames.length) { L.innerHTML = `<li class="empty" style="display:block">Nessuna pagina. Seleziona degli appunti col lazo e premi «Crea pagina», usa lo strumento Cornice o aggiungi un formato qui sopra.</li>`; return; }
    L.innerHTML = S.frames.map((f, i) => `<li data-id="${esc(f.id)}" class="${f.id === S.selFrame ? 'on' : ''}"><img alt="" src="${frameThumb(f)}"><div><div class="t">${esc(f.title || 'Pagina ' + (i + 1))}</div><div class="n">Pagina ${i + 1}${f.locked ? ' · bloccata' : ''}</div></div>
      <div class="acts"><button class="ib" data-m="-1" title="Sposta su" ${i === 0 ? 'disabled' : ''}>${ic('up')}</button><button class="ib" data-m="1" title="Sposta giù" ${i === S.frames.length - 1 ? 'disabled' : ''}>${ic('down')}</button></div></li>`).join('');
    L.querySelectorAll('li[data-id]').forEach(li => {
      li.onclick = e => {
        const m = e.target.closest('[data-m]');
        if (m) { e.stopPropagation(); moveFrame(li.dataset.id, +m.dataset.m); return; }
        A.goToFrame(li.dataset.id); renderPages();
      };
      li.ondblclick = () => renameFrame(li.dataset.id);
    });
  }
  function moveFrame(id, d) {
    const i = S.frames.findIndex(f => f.id === id), j = i + d;
    if (j < 0 || j >= S.frames.length) return;
    A.frameEdit(() => { const [f] = S.frames.splice(i, 1); S.frames.splice(j, 0, f); });
    renderPages();
  }

  /* ---------- modali ---------- */
  const modal = $('#modal'), card = modal.querySelector('.card');
  function openModal(html) { card.innerHTML = html; modal.hidden = false; closePops(); return card; }
  function closeModal() { modal.hidden = true; card.innerHTML = ''; }
  A.modalOpen = () => !modal.hidden; A.closeModal = closeModal;
  modal.addEventListener('pointerdown', e => { if (e.target === modal) closeModal(); });
  function ask(t, fields, ok, okLabel = 'Salva') {
    const c = openModal(`<h2>${esc(t)}</h2><form>${fields.map((f, i) => `<label class="field"><span>${esc(f.label)}</span><input name="${f.k}" value="${esc(f.v)}" ${f.list ? `list="dl${i}"` : ''} autocomplete="off">${f.list ? `<datalist id="dl${i}">${f.list.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}</label>`).join('')}
      <div class="foot"><button type="button" class="btn" data-x>Annulla</button><button class="btn primary">${esc(okLabel)}</button></div></form>`);
    const form = c.querySelector('form');
    c.querySelector('[data-x]').onclick = closeModal;
    form.onsubmit = e => { e.preventDefault(); const v = {}; fields.forEach(f => v[f.k] = form.elements[f.k].value); closeModal(); ok(v); };
    setTimeout(() => { const i = form.querySelector('input'); i.focus(); i.select(); }, 30);
  }
  A.confirmBox = (...a) => confirmBox(...a);
  function confirmBox(t, msg, acts) {
    const c = openModal(`<h2>${esc(t)}</h2><p>${esc(msg)}</p><div class="foot"><button class="btn" data-x>Annulla</button>${acts.map((a, i) => `<button class="btn ${a[2] || 'primary'}" data-i="${i}">${esc(a[0])}</button>`).join('')}</div>`);
    c.querySelector('[data-x]').onclick = closeModal;
    c.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { closeModal(); acts[+b.dataset.i][1](); });
  }

  /* ---------- impostazioni ---------- */
  /* ---------- barra: trascinamento con penna, dito o mouse, lancio con inerzia e «tac» ----------
     La barra scorre quando è più lunga dello schermo. Si trascina in qualunque punto (anche sopra
     i pulsanti: oltre 8 px di movimento il tocco diventa trascinamento e il clic non scatta); al
     rilascio continua con la velocità del gesto e rallenta per attrito. Ogni 40 px un «tac». */
  (function toolScroll() {
    const col = () => getComputedStyle(tools).flexDirection === 'column';
    const pos = () => col() ? tools.scrollTop : tools.scrollLeft;
    const setPos = v => { if (col()) tools.scrollTop = v; else tools.scrollLeft = v; };
    const room = () => col() ? tools.scrollHeight - tools.clientHeight : tools.scrollWidth - tools.clientWidth;
    const at = e => col() ? e.clientY : e.clientX;
    const STEP = 40, SLOP = 8;
    let drag = null, v = 0, raf = 0, noClick = 0, ac = null, noise = null, lastStep = null, lastTac = 0, wheelUntil = 0;

    function tac(speed) {
      if (!S.set.tick || !ac) return;
      const t0 = performance.now(); if (t0 - lastTac < 28) return; lastTac = t0;
      try {
        if (ac.state === 'suspended') ac.resume();
        const t = ac.currentTime, src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = 2600 + Math.min(1, speed) * 900; bp.Q.value = 4;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
        src.connect(bp).connect(g).connect(ac.destination); src.start(t); src.stop(t + 0.035);
      } catch (e) { /* audio non disponibile */ }
    }
    function audioInit() {
      if (ac || !S.set.tick) return;
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        noise = ac.createBuffer(1, Math.round(ac.sampleRate * 0.03), ac.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      } catch (e) { ac = null; }
    }
    // sfumature ai bordi dove ci sono strumenti nascosti
    const edges = () => { const p = pos(), r = room(); tools.classList.toggle('more-start', p > 2); tools.classList.toggle('more-end', p < r - 2); };
    new ResizeObserver(edges).observe(tools);
    new MutationObserver(edges).observe(tools, { attributes: true, attributeFilter: ['data-dock'], childList: true });
    tools.addEventListener('scroll', () => {
      edges();
      const s = Math.floor(pos() / STEP);
      if (lastStep !== null && s !== lastStep && (drag || raf || performance.now() < wheelUntil)) tac(Math.abs(v));
      lastStep = s;
    }, { passive: true });

    function stopFling() { cancelAnimationFrame(raf); raf = 0; }
    function fling() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let t = null, p = pos();
      const step = now => {
        const dt = t === null ? 0 : Math.max(0, Math.min(40, now - t)); t = now;
        p = Math.max(0, Math.min(room(), p + v * dt)); setPos(p);
        v *= Math.pow(0.9965, dt); // attrito: dimezza la velocità in circa 200 ms
        if (Math.abs(v) < 0.03 || p <= 0 || p >= room()) { raf = 0; v = 0; return; }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    tools.addEventListener('pointerdown', e => {
      audioInit();
      stopFling();
      if (e.button > 0 || room() <= 0) return;
      drag = { id: e.pointerId, p0: at(e), s0: pos(), moved: false, target: e.target, pts: [[e.timeStamp, at(e)]] };
    });
    tools.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = at(e) - drag.p0;
      if (!drag.moved) {
        if (Math.abs(d) < SLOP) return;
        drag.moved = true;
        try { tools.setPointerCapture(e.pointerId); } catch (_) { }
        // annulla la pressione lunga di un preferito, che salverebbe il colore
        drag.target.dispatchEvent(new PointerEvent('pointerleave', { pointerId: e.pointerId }));
      }
      e.preventDefault();
      setPos(drag.s0 - d);
      drag.pts.push([e.timeStamp, at(e)]);
      while (drag.pts.length > 2 && e.timeStamp - drag.pts[0][0] > 90) drag.pts.shift();
      const [t0, p0] = drag.pts[0]; v = e.timeStamp > t0 ? -(at(e) - p0) / (e.timeStamp - t0) : 0;
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) {
        noClick = performance.now() + 400;
        const [t0, p0] = drag.pts[0];
        v = e.timeStamp - t0 > 0 && e.timeStamp - drag.pts[drag.pts.length - 1][0] < 100 ? -(at(e) - p0) / (e.timeStamp - t0) : 0;
        v = Math.max(-6, Math.min(6, v));
        if (e.type === 'pointerup' && Math.abs(v) > 0.15) fling(); else v = 0;
      }
      drag = null;
    };
    tools.addEventListener('pointerup', end);
    tools.addEventListener('pointercancel', end);
    // dopo un trascinamento il rilascio non deve premere il pulsante sotto la penna
    tools.addEventListener('click', e => { if (performance.now() < noClick) { e.stopPropagation(); e.preventDefault(); noClick = 0; } }, true);
    tools.addEventListener('wheel', () => { audioInit(); stopFling(); wheelUntil = performance.now() + 200; }, { passive: true });
  })();

  async function saveSettings() { await Store.kvSet('settings', { v: 2, set: S.set, opts: S.opts, favs: S.favs }); }
  function openSettings() {
    const s = S.set;
    const sel = (k, opts) => `<select data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const tog = (k, l, sub) => `<label class="tog"><span>${l}${sub ? `<small style="display:block;color:var(--muted);font-size:12px">${sub}</small>` : ''}</span><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}></label>`;
    const rng = (k, min, max, step, fmt) => `<div class="range"><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"><b data-o="${k}" style="min-width:58px;text-align:right">${fmt(s[k])}</b></div>`;
    const F = { minW: v => Math.round(v * 100) + '%', stab: v => v + '%', palmMs: v => v + ' ms', holdMs: v => v + ' ms' };
    const c = openModal(`<h2>Impostazioni</h2>
      <h3>Penna</h3>
      <div class="row"><span>Curva di pressione</span>${sel('curve', [['soft', 'Morbida'], ['linear', 'Lineare'], ['firm', 'Rigida']])}</div>
      <div class="row"><span>Spessore minimo<small>rispetto al massimo, a pressione zero</small></span>${rng('minW', 0.05, 1, 0.05, F.minW)}</div>
      <div class="row"><span>Stabilizzatore<small>rende più fluida la scrittura veloce</small></span>${rng('stab', 0, 90, 5, F.stab)}</div>
      <div class="row"><span>Pulsante laterale</span>${sel('barrel', [['eraser', 'Gomma'], ['lasso', 'Selezione a lazo']])}</div>
      ${tog('shapes', 'Riconoscimento forme', 'Tieni ferma la penna a fine tratto: linea, freccia, rettangolo, cerchio, triangolo')}
      <div class="row"><span>Attesa per le forme</span>${rng('holdMs', 250, 1000, 50, F.holdMs)}</div>
      <h3>Dita e palm rejection</h3>
      <div class="row"><span>Un dito</span>${sel('oneFinger', [['pan', 'Sposta il foglio'], ['ignore', 'Ignora (solo due dita)']])}</div>
      <div class="row"><span>Ritardo dopo la penna<small>le dita restano ignorate per questo tempo</small></span>${rng('palmMs', 0, 600, 25, F.palmMs)}</div>
      ${tog('tapGestures', 'Tocco con 2 dita = Annulla, 3 dita = Ripeti')}
      ${tog('fingerDraw', 'Disegna con il dito', 'Per schermi senza penna: un dito scrive, due dita navigano')}
      <h3>Mouse e interfaccia</h3>
      ${tog('adaptive', 'Zoom adattivo', 'Se inizi a scrivere molto lontano dal 100% (sotto 50% o sopra 200%), quel livello diventa il nuovo 100%: spessori, testo e pagine restano naturali')}
      <div class="row"><span>Rotellina del mouse</span>${sel('wheel', [['zoom', 'Zoom'], ['scroll', 'Scorri (Ctrl = zoom)']])}</div>
      <div class="row"><span>Posizione barra strumenti</span>${sel('dock', [['left', 'Sinistra'], ['right', 'Destra (mancini)'], ['top', 'In alto'], ['bottom', 'In basso']])}</div>
      ${tog('mini', 'Mostra la minimappa')}
      ${tog('tick', 'Suono della barra', 'Un «tac» leggero per ogni strumento che scorre quando trascini o lanci la barra')}
      <h3>Scrittura a mano in testo</h3>
      <div class="row"><span>Modello offline<small id="htrState">${htrReady ? 'Pronto: funziona anche senza rete' : 'Circa 90 MB, scaricati una sola volta dal sito dell\u2019app'}</small></span><button class="btn" id="htrGet">${htrReady ? 'Verifica' : 'Scarica ora'}</button></div>
      <p class="hint" style="margin-top:0">Seleziona la scrittura col lazo e premi «In testo». Il riconoscimento avviene sul PC; il modello è addestrato soprattutto sull\u2019inglese, quindi con accenti e corsivo stretto può sbagliare: il testo resta modificabile prima di confermare.</p>
      <h3>Dettatura</h3>
      <div class="row"><span>Motore<small>Whisper lavora sul PC e mette la punteggiatura; il riconoscimento di Chrome/Edge mostra il testo mentre parli ma richiede la rete</small></span>${sel('dictEngine', [['auto', 'Automatico'], ['whisper', 'Whisper (offline)'], ['web', 'Chrome/Edge (online)']])}</div>
      <div class="row"><span>Modello Whisper<small>Turbo: qualità massima ma solo con una scheda grafica veloce, altrimenti il disegno va a scatti (~560 MB). Small sul processore: un po' più lento, il disegno resta fluido (~250 MB). Automatico: prova Turbo e passa a Small se è lento</small></span>${sel('dictModel', [['auto', 'Automatico'], ['turbo', 'Large v3 Turbo (scheda grafica)'], ['small-cpu', 'Small sul processore'], ['small', 'Small (scheda grafica)']])}</div>
      <div class="row"><span>Core del processore per Whisper<small>Più core trascrivono più in fretta ma tolgono forza al disegno. Sul Ryzen 7 4700U, 13 s di parlato: 17 s con 1 core, 11,5 s con 2, 8 s con 4 (con scatti del disegno). Vale dalla prossima frase</small></span>${sel('dictThreads', [['1', '1'], ['2', '2 (consigliato)'], ['4', '4']])}</div>
      ${tog('voiceAuto', 'Trascrivi le note vocali in sottofondo', 'Una nota alla volta, dalla più vecchia, su un solo core del processore: non disturba la registrazione né il disegno. Il testo compare sotto ogni nota')}
      <div class="row"><span>Modello vocale offline<small id="dictState">${window.D && D.ready ? 'Pronto: funziona anche senza rete' : 'Si scarica una volta sola da Hugging Face'}</small></span><button class="btn" id="dictGet">${window.D && D.ready ? 'Verifica' : 'Scarica ora'}</button></div>
      <h3>Scorciatoie</h3>
      <div class="keys"><kbd>Ctrl+Z / Ctrl+Y</kbd><span>Annulla / Ripeti</span><kbd>Ctrl+S</kbd><span>Salva su file .note</span><kbd>Spazio + trascina</kbd><span>Sposta il foglio</span><kbd>1–8</kbd><span>Penna, pennarello, evidenziatore, gomma, lazo, testo, cornice, secchiello</span><kbd>[ ]</kbd><span>Spessore − / +</span><kbd>Ctrl+C / X / V / D</kbd><span>Copia, taglia, incolla, duplica</span><kbd>G</kbd><span>Crea pagina dalla selezione</span><kbd>Ctrl+0 / Ctrl+1</kbd><span>Zoom 100% / adatta</span><kbd>Ctrl+E · Ctrl+O</kbd><span>Esporta · Libreria</span><kbd>Ctrl+Shift (tieni premuti)</kbd><span>Dettatura: parla mentre li tieni premuti</span></div>
      <p class="hint">${Store.persistent ? 'I dati sono salvati in questo browser (IndexedDB) a ogni tratto.' : 'Il salvataggio locale non è disponibile qui: i fogli restano solo finché la pagina è aperta. Usa Esporta › Backup.'}</p>
      <div class="foot"><button class="btn" data-reset>Ripristina predefiniti</button><button class="btn primary" data-x>Fatto</button></div>`);
    c.querySelectorAll('[data-k]').forEach(el => {
      const k = el.dataset.k;
      const upd = () => {
        let v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
        s[k] = v;
        const o = c.querySelector(`[data-o="${k}"]`); if (o) o.textContent = F[k](v);
        saveSettings(); applyDock(); A.need(15);
      };
      el.addEventListener(el.type === 'range' ? 'input' : 'change', upd);
    });
    c.querySelector('#dictGet').onclick = () => {
      const st = c.querySelector('#dictState'); st.textContent = 'Scarico… (avanzamento nel pannello Dettatura)';
      D.open(); D.preload();
    };
    c.querySelector('#htrGet').onclick = async () => {
      const st = c.querySelector('#htrState'), bt = c.querySelector('#htrGet');
      bt.disabled = true;
      try {
        await htr('load', [], m => { if (m.type === 'progress') st.textContent = `Scarico il modello: ${pct(m)}`; });
        st.textContent = 'Pronto: funziona anche senza rete'; bt.textContent = 'Verifica';
      } catch (e) { st.textContent = htrErr(e); }
      bt.disabled = false;
    };
    c.querySelector('[data-x]').onclick = closeModal;
    c.querySelector('[data-reset]').onclick = () => { Object.assign(S.set, A.DEF); saveSettings(); applyDock(); openSettings(); };
  }

  /* ---------- download ---------- */
  async function download(blob, name) {
    if (DL) {
      try { await DL.save({ filename: name, data: blob }); A.toast('File salvato'); return true; }
      catch (e) { if (e && e.code === 'declined') return false; A.toast('Download non disponibile qui'); return false; }
    }
    if (window.showSaveFilePicker && !IN_FRAME) {
      try {
        const ext = name.split('.').pop();
        const h = await showSaveFilePicker({ suggestedName: name, types: [{ description: ext.toUpperCase(), accept: { [blob.type || 'application/octet-stream']: ['.' + ext] } }] });
        const w = await h.createWritable(); await w.write(blob); await w.close();
        A.toast('Salvato: ' + h.name); return true;
      } catch (e) { if (e.name === 'AbortError') return false; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    return true;
  }
  const safe = s => (s || 'foglio').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 80) || 'foglio';
  const noteExt = () => (DL ? 'json' : 'note');

  /* ---------- esportazione ---------- */
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector(`script[data-src="${src}"]`)) return res();
      const s = document.createElement('script'); s.src = src; s.dataset.src = src;
      s.onload = res; s.onerror = () => rej(new Error('Impossibile caricare ' + src));
      document.head.append(s);
    });
  }
  const allItems = () => [...S.byId.values()];
  function regionOf(scope) {
    if (scope === 'view') { const [w, h] = A.viewSize(), [x0, y0] = A.toW(0, 0), [x1, y1] = A.toW(w, h); return { x0, y0, x1, y1 }; }
    if (scope === 'sheet') { const b = A.contentBounds(); if (!b) return null; const p = 40; return { x0: b.x0 - p, y0: b.y0 - p, x1: b.x1 + p, y1: b.y1 + p }; }
    const f = S.frames.find(x => x.id === scope); return f ? { x0: f.x, y0: f.y, x1: f.x + f.w, y1: f.y + f.h, frame: true } : null;
  }
  function exportDoc(o) { return o.light && S.doc.paper === 'dark' ? { ...S.doc, paper: 'white' } : S.doc; }
  function renderScope(scope, scale, o) {
    const r = regionOf(scope); if (!r) return null;
    const max = 6000, s = Math.min(scale, max / (r.x1 - r.x0), max / (r.y1 - r.y0));
    const items = r.frame ? [...A.membersOf(S.frames.find(f => f.id === scope))].map(i => S.byId.get(i)) : allItems();
    return R.renderRegion(r, s, exportDoc(o), items, r.frame ? [] : S.frames, { pageBg: r.frame, pattern: o.pattern, darkUI: o.light ? false : A.darkUI() });
  }
  async function waitImages() { for (let i = 0; i < 40 && !R.imgsLoaded(); i++) await new Promise(r => setTimeout(r, 50)); }
  // unità di scala: pagina = quella con cui è stata creata, altrimenti quella attuale del foglio
  function unitOf(scope) { const f = S.frames.find(x => x.id === scope); return (f && f.u) || (f ? 1 : A.U()); }
  async function exportPDF(scopes, o) {
    A.toast('Preparo il PDF…');
    await loadScript('vendor/jspdf.umd.min.js');
    await waitImages();
    const { jsPDF } = window.jspdf;
    let pdf = null;
    for (const sc of scopes) {
      const r = regionOf(sc); if (!r) continue;
      const u = unitOf(sc), w = (r.x1 - r.x0) * 0.75 / u, h = (r.y1 - r.y0) * 0.75 / u, ori = w > h ? 'l' : 'p';
      const c = renderScope(sc, 2.2 / u, o);
      if (!pdf) pdf = new jsPDF({ orientation: ori, unit: 'pt', format: [w, h], compress: true });
      else pdf.addPage([w, h], ori);
      pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, w, h, undefined, 'FAST');
    }
    if (!pdf) { A.toast('Niente da esportare'); return; }
    pdf.setProperties({ title: S.doc.title, creator: 'Inchiostro' });
    await download(pdf.output('blob'), safe(S.doc.title) + '.pdf');
  }
  async function exportPNG(scope, o) {
    await waitImages();
    const c = renderScope(scope, o.scale / unitOf(scope), o);
    if (!c) { A.toast('Niente da esportare'); return; }
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    await download(blob, safe(S.doc.title) + '.png');
  }
  function exportSVG(scope, o) {
    const r = regionOf(scope); if (!r) { A.toast('Niente da esportare'); return; }
    const d = exportDoc(o), dark = R.paperKey(d, o.light ? false : A.darkUI()) === 'dark';
    const items = (r.frame ? [...A.membersOf(S.frames.find(f => f.id === scope))].map(i => S.byId.get(i)) : allItems())
      .filter(it => it.bb.x1 >= r.x0 && it.bb.x0 <= r.x1 && it.bb.y1 >= r.y0 && it.bb.y0 <= r.y1).sort((a, b) => a.z - b.z);
    const ord = [...items.filter(i => i.type === 'image'), ...items.filter(i => i.type === 'fill'), ...items.filter(i => i.tool === 'hl'), ...items.filter(i => i.type !== 'image' && i.type !== 'fill' && i.tool !== 'hl')];
    const w = r.x1 - r.x0, h = r.y1 - r.y0, f2 = v => Math.round(v * 100) / 100;
    const bg = R[r.frame ? 'PAGE' : 'PAPER'][R.paperKey(d, o.light ? false : A.darkUI())];
    const body = ord.map(it => {
      if (it.type === 'fill') return `<path d="${G.toSVGPath(it)}" fill="${esc(R.adapt(it.color, dark))}" fill-rule="evenodd"/>`;
      if (it.type === 'stroke') {
        const col = esc(R.adapt(it.color, dark)), dd = G.toSVGPath(it);
        if (it.tool === 'hl') return `<path d="${dd}" fill="none" stroke="${esc(it.color)}" stroke-width="${f2(it.pts[2] * 2)}" stroke-linecap="${it.sq ? 'butt' : 'round'}" stroke-linejoin="round" opacity="${dark ? 0.42 : 0.55}" style="mix-blend-mode:${dark ? 'screen' : 'multiply'}"/>`;
        if (it.cw) return `<path d="${dd}" fill="none" stroke="${col}" stroke-width="${f2(it.pts[2] * 2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        return `<path d="${dd}" fill="${col}"/>`;
      }
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2, tr = `translate(${f2(cx)} ${f2(cy)}) rotate(${f2((it.rot || 0) * 180 / Math.PI)})`;
      if (it.type === 'text') return `<g transform="${tr}"><text font-family="Segoe UI, system-ui, sans-serif" font-size="${f2(it.size)}" fill="${esc(R.adapt(it.color, dark))}">${String(it.text).split('\n').map((l, i) => `<tspan x="${f2(-it.w / 2)}" y="${f2(-it.h / 2 + i * it.size * 1.3 + it.size * 1.02)}" xml:space="preserve">${esc(l)}</tspan>`).join('')}</text></g>`;
      return `<g transform="${tr}"><image href="${esc(it.src)}" x="${f2(-it.w / 2)}" y="${f2(-it.h / 2)}" width="${f2(it.w)}" height="${f2(it.h)}" preserveAspectRatio="none"/></g>`;
    }).join('\n');
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${f2(w / unitOf(scope))}" height="${f2(h / unitOf(scope))}" viewBox="${f2(r.x0)} ${f2(r.y0)} ${f2(w)} ${f2(h)}">\n<rect x="${f2(r.x0)}" y="${f2(r.y0)}" width="${f2(w)}" height="${f2(h)}" fill="${bg}"/>\n${body}\n</svg>`;
    return download(new Blob([svg], { type: 'image/svg+xml' }), safe(S.doc.title) + '.svg');
  }
  function noteBlob(doc, items) {
    const d = { ...doc }; delete d.thumb;
    return new Blob([JSON.stringify({ format: 'inchiostro-note', version: 1, doc: d, items })], { type: 'application/json' });
  }
  async function exportNote() { await A.flush(); return download(noteBlob(A.docRecord(), allItems()), safe(S.doc.title) + '.' + noteExt()); }
  async function exportAll() {
    await A.flush();
    const docs = await Store.listDocs(), out = [];
    for (const d of docs) { const it = await Store.loadItems(d.id); const dd = { ...d }; delete dd.thumb; out.push({ doc: dd, items: it }); }
    const blob = new Blob([JSON.stringify({ format: 'inchiostro-backup', version: 1, docs: out })], { type: 'application/json' });
    return download(blob, `inchiostro-backup-${new Date().toLocaleDateString('it-IT').replace(/\//g, '-')}.json`);
  }
  function openExport(frameId) {
    const n = S.frames.length;
    const scopes = [['view', 'Vista corrente'], ['sheet', 'Intero foglio'], ...S.frames.map((f, i) => [f.id, `Pagina ${i + 1}: ${f.title || 'Pagina ' + (i + 1)}`])];
    const c = openModal(`<h2>Esporta</h2>
      <div class="opts">
        <label class="opt"><input type="radio" name="fmt" value="pdf" checked>PDF<small>${n ? n + (n === 1 ? ' pagina' : ' pagine') + ' dalle cornici' : 'intero foglio'}</small></label>
        <label class="opt"><input type="radio" name="fmt" value="png">Immagine PNG</label>
        <label class="opt"><input type="radio" name="fmt" value="svg">Immagine vettoriale SVG</label>
        <label class="opt"><input type="radio" name="fmt" value="note">Backup del foglio (.${noteExt()})<small>riapribile su un altro PC</small></label>
        <label class="opt"><input type="radio" name="fmt" value="all">Backup di tutti i fogli (.json)</label>
      </div>
      <div id="exO"></div>
      <div class="foot"><button class="btn" data-x>Annulla</button><button class="btn primary" data-go>${ic('export')}Esporta</button></div>`);
    const exO = c.querySelector('#exO');
    const fmt = () => c.querySelector('input[name=fmt]:checked').value;
    const draw = () => {
      const f = fmt();
      if (f === 'note' || f === 'all') { exO.innerHTML = `<p class="hint">${f === 'note' ? 'Con Ctrl+S puoi anche salvare direttamente in una cartella (es. OneDrive) e sovrascrivere lo stesso file.' : 'Un unico file con tutti i quaderni, per il trasferimento su un altro PC.'}</p>`; return; }
      const sc = f === 'pdf' ? [['frames', `Tutte le pagine in ordine (${n})`], ['sheet', 'Intero foglio in una pagina'], ...S.frames.map((fr, i) => [fr.id, `Solo pagina ${i + 1}: ${fr.title || 'Pagina ' + (i + 1)}`])] : scopes;
      const def = frameId || (f === 'pdf' ? (n ? 'frames' : 'sheet') : 'sheet');
      exO.innerHTML = `<h3>Contenuto</h3><select id="exS">${sc.filter(s => !(s[0] === 'frames' && !n)).map(s => `<option value="${esc(s[0])}" ${s[0] === def ? 'selected' : ''}>${esc(s[1])}</option>`).join('')}</select>
        ${f === 'png' ? `<h3>Risoluzione</h3><select id="exR"><option value="1">1× (schermo)</option><option value="2" selected>2× (nitida)</option><option value="3">3× (stampa)</option></select>` : ''}
        <label class="tog"><span>Includi pattern dello sfondo</span><input type="checkbox" id="exP" checked></label>
        <label class="tog"><span>Versione chiara per la stampa<small style="display:block;color:var(--muted);font-size:12px">se il foglio usa la carta scura</small></span><input type="checkbox" id="exL" checked></label>`;
    };
    c.querySelectorAll('input[name=fmt]').forEach(r => r.onchange = draw);
    draw();
    c.querySelector('[data-x]').onclick = closeModal;
    c.querySelector('[data-go]').onclick = async () => {
      const f = fmt(), sc = c.querySelector('#exS')?.value;
      const o = { pattern: c.querySelector('#exP')?.checked, light: c.querySelector('#exL')?.checked, scale: +(c.querySelector('#exR')?.value || 2) };
      closeModal();
      try {
        if (f === 'pdf') await exportPDF(sc === 'frames' ? S.frames.map(x => x.id) : [sc], o);
        else if (f === 'png') await exportPNG(sc, o);
        else if (f === 'svg') await exportSVG(sc, o);
        else if (f === 'note') await exportNote();
        else await exportAll();
      } catch (e) { console.error(e); A.toast('Esportazione non riuscita: ' + e.message); }
    };
  }
  A.openExport = openExport;

  /* Ctrl+S: salva su file con File System Access API (stesso file ogni volta) */
  const handles = new Map();
  async function saveToFile() {
    await A.flush();
    const id = S.doc.id, blob = noteBlob(A.docRecord(), allItems());
    if (window.showSaveFilePicker && !IN_FRAME) {
      try {
        let h = handles.get(id) || await Store.kvGet('fh:' + id);
        if (h && h.queryPermission && (await h.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') h = null;
        if (!h) {
          h = await showSaveFilePicker({ suggestedName: safe(S.doc.title) + '.note', types: [{ description: 'Foglio Inchiostro', accept: { 'application/x-inchiostro-note': ['.note'] } }] });
          handles.set(id, h); Store.kvSet('fh:' + id, h);
        }
        const w = await h.createWritable(); await w.write(blob); await w.close();
        A.toast('Salvato in ' + h.name); return;
      } catch (e) { if (e.name === 'AbortError') return; console.warn(e); }
    }
    await download(blob, safe(S.doc.title) + '.' + noteExt());
  }
  A.saveToFile = saveToFile;

  /* ---------- importazione ---------- */
  function readAs(file, how) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r[how](file); }); }
  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  async function importImage(file, at) {
    let src = await readAs(file, 'readAsDataURL');
    let im = await loadImg(src);
    const MAX = 2400;
    if (Math.max(im.naturalWidth, im.naturalHeight) > MAX) {
      const k = MAX / Math.max(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      src = /jpe?g/.test(file.type) ? c.toDataURL('image/jpeg', 0.9) : c.toDataURL('image/png');
      im = await loadImg(src);
    }
    const [vw, vh] = A.viewSize(), z = S.view.z;
    const k = Math.min(1, vw * 0.55 / z / im.naturalWidth, vh * 0.55 / z / im.naturalHeight);
    const w = im.naturalWidth * k, h = im.naturalHeight * k;
    const [cx, cy] = at || A.toW(vw / 2, vh / 2);
    return { type: 'image', src, x: cx - w / 2, y: cy - h / 2, w, h, rot: 0 };
  }
  async function loadPdfJs() {
    if (window.pdfjsLib) return window.pdfjsLib;
    if (location.origin === 'null' || IN_FRAME) await loadScript('vendor/pdf.worker.min.js'); // worker nel thread principale se i Worker non sono ammessi
    await loadScript('vendor/pdf.min.js');
    const lib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
    lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.js', location.href).href;
    return lib;
  }
  async function importPDF(file) {
    A.adaptScale(); A.toast('Apro il PDF…');
    const lib = await loadPdfJs();
    const data = new Uint8Array(await readAs(file, 'readAsArrayBuffer'));
    const pdf = await lib.getDocument({ data }).promise;
    const n = Math.min(pdf.numPages, 200);
    const b = A.contentBounds();
    let x = b ? b.x1 + 160 : A.toW(A.viewSize()[0] / 2, 0)[0] - 400, y = b ? b.y0 + 30 : A.toW(0, 120)[1];
    const items = [], frames = [], name = file.name.replace(/\.pdf$/i, '');
    for (let i = 1; i <= n; i++) {
      A.toast(`Importo il PDF: pagina ${i} di ${n}`);
      const page = await pdf.getPage(i), v1 = page.getViewport({ scale: 96 / 72 });
      const sc = Math.min(2, 2600 / Math.max(v1.width, v1.height));
      const vp = page.getViewport({ scale: 96 / 72 * sc });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const u = A.U(), w = v1.width * u, h = v1.height * u;
      items.push({ type: 'image', src: c.toDataURL('image/jpeg', 0.88), x, y, w, h, rot: 0, locked: true, pdf: true });
      frames.push({ id: G.uid(), x, y, w, h, title: `${name} · p. ${i}`, color: null, locked: false, u });
      y += h + 90 * u;
    }
    A.insertItems(items, false);
    A.frameEdit(() => S.frames.push(...frames));
    A.toast(`PDF importato: ${n} pagine. Le pagine sono bloccate come sfondo, scrivici sopra.`);
    if (frames[0]) A.goToFrame(frames[0].id);
    if (pdf.numPages > n) A.toast(`Importate le prime ${n} pagine di ${pdf.numPages}`);
  }
  async function importNoteFile(file, handle) {
    const txt = await readAs(file, 'readAsText');
    let j;
    try { j = JSON.parse(txt); } catch (e) { A.toast('File non valido'); return; }
    if (j.format === 'inchiostro-backup') {
      for (const e of j.docs) { const d = { ...e.doc, id: G.uid() }; await Store.save(d.id, e.items, [], d); }
      A.toast(`${j.docs.length} fogli importati`);
      if (!$('#library').hidden) renderLibrary();
      return;
    }
    if (j.format !== 'inchiostro-note') { A.toast('Formato non riconosciuto'); return; }
    const d = j.doc;
    const doc = await A.createDoc(d.title, d.folder, j.items, { paper: d.paper, pattern: d.pattern, spacing: d.spacing, frames: d.frames || [], tags: d.tags || [], view: d.view || null });
    if (handle) { handles.set(doc.id, handle); Store.kvSet('fh:' + doc.id, handle); }
    closeLibrary();
    A.toast('Aperto: ' + doc.title);
  }
  async function importFiles(files, at) {
    const imgs = [];
    for (const f of files) {
      try {
        if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) await importPDF(f);
        else if (/^image\//.test(f.type)) imgs.push(await importImage(f, at));
        else if (/\.(note|json)$/i.test(f.name)) await importNoteFile(f);
      } catch (e) { console.error(e); A.toast('Importazione non riuscita: ' + (f.name || 'file')); }
    }
    if (imgs.length) {
      imgs.forEach((it, i) => { it.x += i * 30; it.y += i * 30; });
      A.insertItems(imgs); A.setTool('lasso');
      A.toast(imgs.length === 1 ? 'Immagine inserita: usa «Blocca» per renderla uno sfondo' : `${imgs.length} immagini inserite`);
    }
  }
  A.importFiles = importFiles;
  $('#fImg').onchange = e => { importFiles([...e.target.files]); e.target.value = ''; };
  $('#fNote').onchange = async e => { for (const f of e.target.files) await importNoteFile(f); e.target.value = ''; };
  addEventListener('dragover', e => { e.preventDefault(); });
  addEventListener('drop', e => {
    e.preventDefault();
    const files = [...(e.dataTransfer?.files || [])];
    if (files.length) importFiles(files, A.toW(e.clientX, e.clientY));
  });

  /* ---------- libreria ---------- */
  const lib = $('#library');
  let libFolder = '__all';
  async function openLibrary() {
    closePops(); if (S.textEd) commitText();
    await A.flush();
    lib.hidden = false;
    renderLibrary();
    setTimeout(() => $('#libQ').focus(), 50);
  }
  A.openLibrary = openLibrary;
  function closeLibrary() { if (S.doc) lib.hidden = true; }
  $('#libClose').onclick = closeLibrary;
  $('#libQ').oninput = () => renderLibrary();
  $('#libNew').onclick = async () => { await A.createDoc('Senza titolo', libFolder.startsWith('__') ? '' : libFolder); closeLibrary(); };
  $('#libImport').onclick = () => $('#fNote').click();
  const fmtDate = t => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  async function renderLibrary() {
    let docs = await Store.listDocs();
    docs.sort((a, b) => b.updated - a.updated);
    const folders = [...new Set(docs.map(d => d.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
    $('#libFolders').innerHTML = [['__all', 'Tutti'], ...folders.map(f => [f, f]), ['__none', 'Senza quaderno']].map(([v, l]) => `<button data-f="${esc(v)}" class="${v === libFolder ? 'on' : ''}">${v.startsWith('__') ? esc(l) : `${esc(l)}`}</button>`).join('');
    $('#libFolders').querySelectorAll('button').forEach(b => b.onclick = () => { libFolder = b.dataset.f; renderLibrary(); });
    const q = $('#libQ').value.trim().toLowerCase();
    if (libFolder === '__none') docs = docs.filter(d => !d.folder); else if (libFolder !== '__all') docs = docs.filter(d => d.folder === libFolder);
    if (q) docs = docs.filter(d => [d.title, d.folder, ...(d.tags || []), ...(d.frames || []).map(f => f.title)].some(s => s && s.toLowerCase().includes(q)));
    const note = $('#libNote');
    note.hidden = Store.persistent; note.textContent = 'Il salvataggio locale non è disponibile in questa finestra: i fogli restano finché la pagina è aperta. Usa Esporta › Backup per conservarli, oppure installa l’app.';
    $('#libGrid').innerHTML = `<button class="dcard new" id="libNew2">${ic('plus')}Nuovo foglio</button>` + docs.map(d => {
      const pg = (d.frames || []).length, match = q && (d.frames || []).find(f => f.title && f.title.toLowerCase().includes(q));
      return `<div class="dcard${S.doc && d.id === S.doc.id ? ' cur' : ''}" data-id="${esc(d.id)}" tabindex="0" role="button">
        <div class="th">${d.thumb ? `<img alt="" src="${esc(d.thumb)}">` : ''}</div>
        <div class="meta"><div class="tt">${esc(d.title)}</div>
        <div class="sub">${d.folder ? esc(d.folder) + ' · ' : ''}${fmtDate(d.updated)}${pg ? ` · ${pg} ${pg === 1 ? 'pagina' : 'pagine'}` : ''}</div>
        ${match ? `<div class="sub">Pagina: «${esc(match.title)}»</div>` : ''}
        ${(d.tags || []).length ? `<div class="tags">${d.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>
        <button class="ib sm more" data-more title="Azioni">${ic('more')}</button></div>`;
    }).join('');
    $('#libNew2').onclick = () => $('#libNew').click();
    $('#libGrid').querySelectorAll('.dcard[data-id]').forEach(el => {
      const id = el.dataset.id;
      el.onclick = async e => {
        if (e.target.closest('[data-more]')) { docMenu(id, e.target.closest('[data-more]')); return; }
        if (!S.doc || id !== S.doc.id) await A.openDoc(id);
        closeLibrary();
      };
      el.onkeydown = e => { if (e.key === 'Enter') el.click(); };
    });
  }
  async function docMenu(id, anchor) {
    const d = await Store.getDoc(id); if (!d) return;
    const docs = await Store.listDocs(), folders = [...new Set(docs.map(x => x.folder).filter(Boolean))];
    pop.innerHTML = `<div style="display:grid;gap:6px">
      <button class="btn block" data-a="rename">${ic('edit')}Rinomina</button>
      <button class="btn block" data-a="folder">${ic('lib')}Sposta in quaderno</button>
      <button class="btn block" data-a="tags">${ic('file')}Tag</button>
      <button class="btn block" data-a="dup">${ic('dup')}Duplica</button>
      <button class="btn block" data-a="exp">${ic('export')}Esporta backup</button>
      <button class="btn block" data-a="del" style="color:var(--danger)">${ic('trash')}Elimina</button></div>`;
    popKind = 'doc'; pop.style.zIndex = 55;
    placePop(anchor, 'below');
    const save = async () => { d.updated = Date.now(); await Store.putDoc(d); if (S.doc && S.doc.id === id) { Object.assign(S.doc, { title: d.title, folder: d.folder, tags: d.tags }); title.value = d.title; } renderLibrary(); };
    pop.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      closePops(); pop.style.zIndex = '';
      const a = b.dataset.a;
      if (a === 'rename') ask('Rinomina foglio', [{ k: 't', label: 'Titolo', v: d.title }], v => { d.title = v.t.trim() || 'Senza titolo'; save(); });
      if (a === 'folder') ask('Sposta in quaderno', [{ k: 'f', label: 'Nome del quaderno (vuoto = nessuno)', v: d.folder || '', list: folders }], v => { d.folder = v.f.trim(); save(); }, 'Sposta');
      if (a === 'tags') ask('Tag', [{ k: 't', label: 'Tag separati da virgola', v: (d.tags || []).join(', ') }], v => { d.tags = v.t.split(',').map(s => s.trim()).filter(Boolean); save(); });
      if (a === 'dup') { await A.flush(); const items = await Store.loadItems(id); const nd = { ...d, id: G.uid(), title: d.title + ' (copia)', created: Date.now(), updated: Date.now() }; await Store.save(nd.id, items, [], nd); renderLibrary(); A.toast('Foglio duplicato'); }
      if (a === 'exp') { await A.flush(); const items = await Store.loadItems(id); download(noteBlob(d, items), safe(d.title) + '.' + noteExt()); }
      if (a === 'del') confirmBox(`Eliminare «${d.title}»?`, 'Il foglio e tutte le sue pagine verranno eliminati da questo dispositivo. L’operazione non si può annullare.', [['Elimina', async () => {
        await Store.deleteDoc(id);
        if (S.doc && S.doc.id === id) { S.doc = null; const rest = (await Store.listDocs()).sort((x, y) => y.updated - x.updated); if (rest[0]) await A.openDoc(rest[0].id); else await A.createDoc('Senza titolo'); }
        renderLibrary();
      }, 'danger']]);
    });
  }

  /* ---------- scrittura a mano -> testo (offline) ---------- */
  let htrW = null, htrSeq = 0, htrReady = false;
  const htrCb = new Map();
  const pct = m => m.total ? `${Math.round(m.loaded / m.total * 100)}% di ${Math.round(m.total / 1e6)} MB` : '…';
  const htrErr = e => /Worker|module|import|Failed to fetch|NetworkError/i.test(String(e && e.message))
    ? 'Il riconoscimento non è disponibile in questa finestra: usa l’app installata da GitHub Pages (la prima volta serve la rete per scaricare il modello).'
    : 'Riconoscimento non riuscito: ' + ((e && e.message) || e);
  function htr(kind, images, onMsg) {
    if (!htrW) {
      htrW = new Worker('js/htr-worker.js', { type: 'module' });
      htrW.onmessage = e => { const m = e.data; if (m.type === 'progress') { for (const cb of htrCb.values()) cb(m); return; } const cb = htrCb.get(m.id); if (cb) cb(m); };
      htrW.onerror = e => { const err = new Error(e.message || 'Worker module'); for (const cb of htrCb.values()) cb({ type: 'error', message: err.message }); htrCb.clear(); htrW.terminate(); htrW = null; };
    }
    return new Promise((res, rej) => {
      const id = ++htrSeq;
      htrCb.set(id, m => {
        if (m.type === 'progress' || m.type === 'line') { onMsg && onMsg(m); return; }
        htrCb.delete(id);
        if (m.type === 'done') { if (!htrReady) { htrReady = true; Store.kvSet('htrReady', true); } res(m.texts); }
        else rej(new Error(m.message));
      });
      htrW.postMessage({ id, kind, images });
    });
  }
  // raggruppa i tratti in righe (per altezza) e le ordina dall'alto in basso
  function inkLines(items) {
    const its = items.filter(i => i.type === 'stroke' && i.tool !== 'hl');
    if (!its.length) return [];
    const hs = its.map(i => i.bb.y1 - i.bb.y0).sort((a, b) => a - b);
    const med = Math.max(hs[Math.floor(hs.length / 2)], 6);
    const lines = [];
    // prima i tratti "pieni", poi punti, accenti e trattini si agganciano alla riga più vicina
    const small = it => Math.max(it.bb.y1 - it.bb.y0, (it.bb.x1 - it.bb.x0) * 0.6) < med * 0.45;
    const big = its.filter(i => !small(i)), dots = its.filter(small);
    for (const it of (big.length ? big : its).sort((a, b) => (a.bb.y0 + a.bb.y1) - (b.bb.y0 + b.bb.y1))) {
      const cy = (it.bb.y0 + it.bb.y1) / 2, h = it.bb.y1 - it.bb.y0;
      let best = null, bd = Infinity;
      for (const l of lines) { const d = Math.abs(cy - l.cy); if (d < bd) { bd = d; best = l; } }
      if (best && bd < med * 0.75 + (h > med * 2 ? h * 0.25 : 0)) { best.items.push(it); best.n++; best.cy += (cy - best.cy) / best.n; }
      else lines.push({ items: [it], cy, n: 1 });
    }
    if (big.length) for (const it of dots) {
      const cy = (it.bb.y0 + it.bb.y1) / 2;
      let best = lines[0], bd = Infinity;
      for (const l of lines) { const d = Math.abs(cy - l.cy); if (d < bd) { bd = d; best = l; } }
      best.items.push(it);
    }
    return lines.map(l => ({ items: l.items, bb: G.union(l.items.map(i => i.bb)) })).sort((a, b) => a.bb.y0 - b.bb.y0);
  }
  function rasterLine(line) {
    const b = line.bb, h = Math.max(b.y1 - b.y0, 1), w = Math.max(b.x1 - b.x0, 1), pad = 14;
    let sc = 72 / h;
    if (w * sc > 1600) sc = 1600 / w;
    const c = R.renderRegion({ x0: b.x0 - pad / sc, y0: b.y0 - pad / sc, x1: b.x1 + pad / sc, y1: b.y1 + pad / sc }, sc,
      { paper: 'white', pattern: 'none' }, line.items.map(i => ({ ...i, color: '#000000' })), [], { darkUI: false, pattern: false });
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, rgb = new Uint8ClampedArray(c.width * c.height * 3);
    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { rgb[j] = d[i]; rgb[j + 1] = d[i + 1]; rgb[j + 2] = d[i + 2]; }
    return { data: rgb, width: c.width, height: c.height };
  }
  async function convertSel() {
    const items = [...S.sel].map(id => S.byId.get(id)).filter(Boolean);
    const lines = inkLines(items);
    if (!lines.length) { A.toast('Nella selezione non c’è scrittura a mano'); return; }
    const c = openModal(`<h2>Scrittura in testo</h2><p id="ocrMsg" class="hint" style="margin:0 0 10px">${htrReady ? 'Riconoscimento in corso…' : 'Preparo il modello (la prima volta lo scarica, poi funziona offline)…'}</p>
      <textarea id="ocrTxt" rows="4" style="width:100%;font:17px/1.4 var(--font);padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--lib-bg);color:var(--ink);resize:vertical;-webkit-user-select:text;user-select:text" disabled></textarea>
      <div class="foot"><button class="btn" data-x>Annulla</button><button class="btn" data-add disabled>Aggiungi sotto</button><button class="btn primary" data-rep disabled>Sostituisci i tratti</button></div>`);
    const msg = c.querySelector('#ocrMsg'), ta = c.querySelector('#ocrTxt');
    let cancelled = false;
    c.querySelector('[data-x]').onclick = () => { cancelled = true; closeModal(); };
    let texts;
    try {
      texts = await htr('rec', lines.map(rasterLine), m => {
        if (m.type === 'progress') msg.textContent = `Scarico il modello: ${pct(m)}. Serve solo la prima volta.`;
        if (m.type === 'line') msg.textContent = `Riconosco la riga ${m.done} di ${m.total}…`;
      });
    } catch (e) { if (!cancelled) { msg.textContent = htrErr(e); } return; }
    if (cancelled || modal.hidden) return;
    ta.value = texts.join('\n'); ta.disabled = false; ta.focus();
    msg.textContent = 'Controlla e correggi il testo, poi conferma.';
    c.querySelector('[data-add]').disabled = c.querySelector('[data-rep]').disabled = false;
    const place = replace => {
      const txt = ta.value.replace(/\s+$/, ''); closeModal();
      if (!txt) return;
      const ink = lines.flatMap(l => l.items), bb = G.union(ink.map(i => i.bb));
      const lh = lines.map(l => l.bb.y1 - l.bb.y0).sort((a, b) => a - b)[Math.floor(lines.length / 2)];
      const size = Math.max(12, Math.min(160, Math.round(lh * 0.7)));
      const cnt = {}; ink.forEach(i => cnt[i.color] = (cnt[i.color] || 0) + i.pts.length);
      const color = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || S.opts.text.color;
      const m = R.measure(txt, size);
      const it = A.finish({ id: G.uid(), type: 'text', text: txt, size, color, x: bb.x0, y: replace ? bb.y0 : bb.y1 + size * 0.5, w: m.w, h: m.h, rot: 0, z: A.nextZ() });
      const ch = [{ id: it.id, a: it }];
      if (replace) ink.forEach(i => ch.unshift({ id: i.id, a: null }));
      A.edit(ch);
      S.sel = new Set([it.id]); onSel(); A.need(5);
      A.toast(replace ? 'Convertito in testo (Ctrl+Z per annullare)' : 'Testo aggiunto');
    };
    c.querySelector('[data-rep]').onclick = () => place(true);
    c.querySelector('[data-add]').onclick = () => place(false);
  }

  /* ---------- PWA ---------- */
  let installEv = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; $('#bInstall').hidden = false; });
  $('#bInstall').onclick = async () => { if (!installEv) return; installEv.prompt(); await installEv.userChoice; installEv = null; $('#bInstall').hidden = true; };
  addEventListener('appinstalled', () => { $('#bInstall').hidden = true; A.toast('Inchiostro installato'); });
  if ('serviceWorker' in navigator && !IN_FRAME && /^https:|^http:\/\/(localhost|127\.)/.test(location.href)) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(e => console.warn('SW', e));
  }
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') A.flush(); });
  addEventListener('pagehide', () => A.flush());

  /* ---------- avvio ---------- */
  function welcome() {
    const items = [], T = (text, x, y, size, color = '#1c1d21') => { const m = R.measure(text, size); items.push({ id: G.uid(), type: 'text', text, x, y, size, color, w: m.w, h: m.h, rot: 0, z: items.length + 1 }); };
    T('Benvenuto in Inchiostro', 0, 0, 46);
    T('Un foglio infinito per penna e dita. Questi appunti sono modificabili: cancellali pure.', 0, 70, 19, '#5f6672');
    const tips = [
      ['Penna', 'scrive e disegna; la pressione regola lo spessore. Pulsante laterale = gomma, gomma posteriore supportata.'],
      ['Dita', 'un dito sposta il foglio, due dita spostano e zoomano. Tocco con 2 dita = Annulla, con 3 = Ripeti.'],
      ['Palm rejection', 'quando la penna è vicina allo schermo, il palmo viene ignorato.'],
      ['Forme', 'a fine tratto tieni ferma la penna: linea, freccia, rettangolo, cerchio o triangolo.'],
      ['Lazo', 'seleziona, sposta, ruota e ridimensiona; poi «Crea pagina» per raggruppare in una cornice.'],
      ['Pagine', 'le cornici diventano pagine del PDF, nell’ordine del pannello Pagine.'],
      ['Tastiera', 'Ctrl+Z / Ctrl+Y, Spazio + trascina, 1–7 per gli strumenti, Ctrl+S per salvare su file.']
    ];
    tips.forEach(([k, v], i) => { T(k, 0, 130 + i * 46, 20, '#2b59c3'); T(v, 150, 130 + i * 46, 20); });
    items.forEach(i => A.finish(i));
    const hl = { id: G.uid(), type: 'stroke', tool: 'hl', color: '#ffe14d', cw: true, sq: true, pts: [-4, 46, 13, 520, 46, 13], z: 0 };
    items.push(A.finish(hl));
    const fr = { id: G.uid(), x: 1180, y: -10, w: 794, h: 1123, title: 'Prima pagina', color: null, locked: false };
    const t2 = R.measure('Scrivi qui: questa cornice A4\nè una pagina del PDF.', 22);
    items.push(A.finish({ id: G.uid(), type: 'text', text: 'Scrivi qui: questa cornice A4\nè una pagina del PDF.', x: 1240, y: 50, size: 22, color: '#8a909c', w: t2.w, h: t2.h, rot: 0, z: 99 }));
    return { items, frames: [fr] };
  }
  async function boot() {
    const ok = await Store.init();
    htrReady = !!(await Store.kvGet('htrReady'));
    const saved = await Store.kvGet('settings');
    if (saved) {
      Object.assign(S.set, saved.set || {});
      for (const k in (saved.opts || {})) Object.assign(S.opts[k] || (S.opts[k] = {}), saved.opts[k]);
      if (Array.isArray(saved.favs) && saved.favs.length === 5) S.favs = saved.favs;
      if (!saved.v) { // migrazione: tratto predefinito più corposo
        if (S.opts.pen.size === 3) S.opts.pen.size = 4;
        if (S.set.minW === 0.3) S.set.minW = 0.45;
        S.favs.forEach(f => { if (f.tool === 'pen' && f.size === 3) f.size = 4; });
      }
    }
    buildTools(); applyDock(); onTool();
    let opened = false;
    const params = new URLSearchParams(location.search);
    if (params.has('new')) { await A.createDoc('Senza titolo'); opened = true; }
    if (!opened) {
      const last = await Store.kvGet('last');
      if (last) opened = await A.openDoc(last);
    }
    if (!opened) {
      const docs = (await Store.listDocs()).sort((a, b) => b.updated - a.updated);
      if (docs[0]) opened = await A.openDoc(docs[0].id);
    }
    if (!opened) {
      const w = welcome();
      await A.createDoc('Primo foglio', '', w.items, { frames: w.frames });
      setTimeout(() => A.fitRect({ x0: -40, y0: -60, x1: 2000, y1: 1150 }, false), 0);
    }
    A.onSave('ok');
    if (!ok) A.toast('Salvataggio locale non disponibile qui: usa Esporta › Backup');
    if ('launchQueue' in window) {
      launchQueue.setConsumer(async p => { for (const h of p.files || []) { try { await importNoteFile(await h.getFile(), h); } catch (e) { console.error(e); } } });
    }
  }
  boot().catch(e => { console.error(e); A.toast('Errore di avvio: ' + e.message); });
})();
