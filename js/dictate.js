'use strict';
/* Dettatura ("sbobinamento"): racconti gli appunti a voce e il testo finisce nella nota.
   - Tieni premuti Ctrl+Shift per parlare (push-to-talk), oppure usa il pulsante microfono.
   - Il testo va in un riquadro che compare dove si trova la penna (o il mouse): lo si trascina dove
     si vuole e resta lo stesso oggetto per tutta la dettatura, finché non si chiede un nuovo blocco.
   - Motori: Whisper nel browser (offline, punteggiatura, ottima qualità con WebGPU)
     oppure il riconoscimento vocale di Chrome/Edge (online, testo in tempo reale).
   - Il testo dettato diventa un oggetto di testo della nota: si salva e resta lì. */
const D = (() => {
  const $ = s => document.querySelector(s), S = A.S;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  /* ---------- pannello ---------- */
  const el = document.createElement('div');
  el.id = 'dict'; el.className = 'panel'; el.hidden = true;
  // il testo dettato si vede solo nella nota (riquadro tratteggiato): il pannello resta piccolo
  el.innerHTML = `<div class="dh"><b>Dettatura</b><span id="dEng" class="dEng"></span><span style="flex:1"></span>
      <button class="dhere" id="dHere" hidden title="Il riquadro della dettatura è fuori dallo schermo: portalo qui">Porta qui il riquadro</button>
      <button class="ib" id="dClose" title="Chiudi (il testo resta nella nota)"><svg><use href="#i-x"/></svg></button></div>
    <div class="df"><button id="dMic" class="dmic" title="Avvia / ferma l'ascolto"><svg><use href="#i-mic"/></svg></button>
      <div class="dstat"><span id="dStat">Pronto</span><span id="dLive" class="dlive" aria-live="polite" hidden></span><small>Tocca il microfono della barra per iniziare e di nuovo per fermare, oppure tieni premuti <kbd>Ctrl</kbd>+<kbd>Shift</kbd> mentre parli. Il testo va nel riquadro tratteggiato della nota: trascinalo dove vuoi</small></div>
      <div id="dMeter" class="dmeter"><i></i></div></div>`;
  document.body.appendChild(el);
  const liveEl = $('#dLive'), hereEl = $('#dHere'), stEl = $('#dStat'), micEl = $('#dMic'), meter = $('#dMeter i');

  let pend = null;           // riquadro non ancora riempito: { doc, x, y } in coordinate del foglio
  let interim = '';          // testo provvisorio (non ancora definitivo)
  let listening = false, ptt = false, engine = null, pending = 0;

  function open() { el.hidden = false; showEngine(); render(); }
  function close() { stop(); el.hidden = true; interim = ''; placeBox(); } // il riquadro resta quello della nota
  function toggle() { el.hidden ? open() : close(); }
  $('#dClose').onclick = close;
  micEl.onclick = () => listening ? stop() : start();

  function setStat(s) { stEl.textContent = s; }
  function render() {
    // solo il testo provvisorio (riconoscimento online), su una riga: il definitivo va nella nota
    liveEl.textContent = interim; liveEl.hidden = !interim;
    micEl.classList.toggle('on', listening);
    const bd = document.getElementById('bDict'); if (bd) bd.classList.toggle('on', listening);
    placeBox();
  }

  /* ---------- testo nella nota ---------- */
  function wrap(text, size, maxW) {
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const t = line ? line + ' ' + w : w;
        if (line && R.measure(t, size).w > maxW) { out.push(line); line = w; } else line = t;
      }
      out.push(line);
    }
    return out.join('\n');
  }
  function tidy(s) {
    s = s.replace(/\s+/g, ' ').trim();
    if (!s) return s;
    s = s[0].toUpperCase() + s.slice(1);
    if (!/[.!?…:;,]$/.test(s)) s += '.';
    return s;
  }
  /* ---------- riquadro della dettatura ----------
     Nasce dove si trova la penna (o il mouse) quando parte la dettatura, mostrato come cornice
     tratteggiata sopra la nota. Si trascina con penna, dito o mouse. Ogni nota ha un solo riquadro di
     dettatura (S.doc.dictId, salvato con la nota): tutto il testo dettato si aggiunge lì, anche dopo
     aver chiuso il pannello o riaperto l'app. Se quel testo viene cancellato, ne nasce uno nuovo. */
  const stage = document.getElementById('stage');
  let hoverAt = null, lastAt = null; // lastAt resta anche quando la penna va sulla barra (pulsante del microfono)
  stage.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') hoverAt = lastAt = [e.clientX, e.clientY]; }, { passive: true });
  stage.addEventListener('pointerleave', () => { hoverAt = null; });
  const box = document.createElement('div');
  box.id = 'dbox'; box.hidden = true;
  box.innerHTML = `<div class="dgrip"><span>✥ Dettatura · trascina</span>
      <button id="dEdit" title="Modifica il testo dettato"><svg><use href="#i-edit"/></svg></button>
      <button id="dCopy" title="Copia tutto il testo dettato negli appunti"><svg><use href="#i-copy"/></svg></button></div><span class="dph">Parla…</span>`;
  document.body.appendChild(box);
  const editB = box.querySelector('#dEdit'), copyB = box.querySelector('#dCopy');
  // i pulsanti non avviano il trascinamento del riquadro
  for (const b of [editB, copyB]) b.addEventListener('pointerdown', e => e.stopPropagation());
  editB.onclick = () => {
    const it = cur(); if (!it) return;
    if (listening) stop();
    keep = false; box.hidden = true;
    A.clearSel(); A.openText(it);
  };
  copyB.onclick = async () => {
    const it = cur(); if (!it) return;
    const txt = A.flowSrc ? A.flowSrc(it) : it.text;
    let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (_) { }
    if (!ok) { // ripiego: copia classica da un campo di testo nascosto
      const ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (_) { }
      ta.remove();
    }
    A.toast(ok ? 'Testo della dettatura copiato negli appunti' : 'Non riesco a copiare negli appunti');
  };
  // finita la dettatura il riquadro (con i pulsanti) resta finché non si torna a scrivere sul foglio
  let keep = false;
  stage.addEventListener('pointerdown', () => { if (keep) { keep = false; placeBox(); } });
  const cur = () => { const id = S.doc && S.doc.dictId; return (id && S.byId.get(id)) || null; };
  const spot = () => cur() || (pend && S.doc && pend.doc === S.doc.id ? pend : null);
  function ensureSpot() {
    if (spot()) return;
    const [x, y] = freshSpot();
    pend = { doc: S.doc.id, x, y };
  }
  function freshSpot() {
    const [W, H] = A.viewSize();
    const at = hoverAt || lastAt;
    // non sotto il pannello della dettatura, dove il testo non si vedrebbe
    const pr = el.hidden ? null : el.getBoundingClientRect();
    const ok = at && at[0] > 70 && at[1] > 60 && !(pr && at[1] > pr.top - 40 && at[0] > pr.left - 160 && at[0] < pr.right);
    const [sx, sy] = ok ? at : [Math.max(80, W / 2 - 280), H * 0.22];
    return A.toW(Math.min(sx, W - 120), Math.min(sy, H - 80));
  }
  let dragging = null;
  function boxGeom() {
    const sp = spot(); if (!sp) return null;
    const it = cur(), z = S.view.z;
    const w = Math.max(160, (it ? it.w * z : 0)), h = Math.max(34, it ? it.h * z : S.opts.text.size * 1.3);
    const [sx, sy] = A.toS(sp.x, sp.y), [VW, VH] = A.viewSize();
    return { it, w, h, sx, sy, off: sx + w < 0 || sy + h < 0 || sx > VW || sy > VH };
  }
  // il riquadro si vede a pannello aperto e durante la dettatura (anche col pannello chiuso)
  function placeBox() {
    const g = boxGeom();
    const selected = g && g.it && S.sel.size === 1 && S.sel.has(g.it.id);
    if (!g || S.textEd || (el.hidden && !listening && !pending && !keep && !selected)) { box.hidden = true; hereEl.hidden = true; return; }
    const { it, w, h, sx, sy } = g;
    editB.disabled = copyB.disabled = !it;
    // mostrato solo perché il testo è selezionato: lascia passare penna e dita alle maniglie della selezione
    box.classList.toggle('pass', el.hidden && !listening && !pending && !keep);
    hereEl.hidden = !g.off;
    box.hidden = false;
    box.classList.toggle('empty', !it);
    box.classList.toggle('on', listening || pending > 0);
    const dx = dragging ? dragging.dx : 0, dy = dragging ? dragging.dy : 0;
    box.style.transform = `translate(${Math.round(sx - 6 + dx)}px,${Math.round(sy - 6 + dy)}px)`;
    box.style.width = Math.round(w + 12) + 'px'; box.style.height = Math.round(h + 12) + 'px';
  }
  box.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    box.setPointerCapture(e.pointerId);
    dragging = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
    box.classList.add('drag');
  });
  box.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== dragging.id) return;
    dragging.dx = e.clientX - dragging.x0; dragging.dy = e.clientY - dragging.y0;
    placeBox();
  });
  const dropBox = e => {
    if (!dragging || e.pointerId !== dragging.id) return;
    const z = S.view.z, mx = dragging.dx / z, my = dragging.dy / z;
    dragging = null; box.classList.remove('drag');
    if (mx || my) {
      const it = cur();
      if (it) { const n = A.finish({ ...it, x: it.x + mx, y: it.y + my }); A.edit([{ id: n.id, a: n }]); }
      else if (pend) { pend.x += mx; pend.y += my; }
    }
    placeBox();
  };
  // riquadro fuori dallo schermo: lo si porta dove si trovava la penna (o in alto nella vista), stesso oggetto
  hereEl.onclick = () => bringHere();
  function bringHere() {
    if (!spot()) return;
    const [x, y] = freshSpot(), it = cur();
    if (it) { const n = A.finish({ ...it, x, y }); A.edit([{ id: n.id, a: n }]); }
    else if (pend) { pend.x = x; pend.y = y; }
    placeBox();
  }
  box.addEventListener('pointerup', dropBox);
  box.addEventListener('pointercancel', dropBox);
  // il riquadro segue la vista (pan, zoom) e le modifiche (annulla, lazo)
  for (const k of ['onView', 'onState', 'onSel']) { const prev = A[k]; A[k] = (...a) => { if (prev) prev(...a); placeBox(); }; }

  // durante la modifica il testo è tolto dalla nota (torna alla fine): prima si chiude la modifica,
  // altrimenti il riquadro non trova il suo testo e ne nascerebbe un secondo
  function endEdit() { if (S.textEd) A.commitText(); }
  function addPhrase(p) {
    p = tidy(p);
    if (!p || !S.doc) return;
    endEdit();
    let it = cur();
    if (!it) {
      ensureSpot();
      const z = S.view.z;
      it = { id: G.uid(), type: 'text', text: '', raw: '', size: S.opts.text.size / z, maxW: 560 / z, color: S.opts.text.color, x: pend.x, y: pend.y, rot: 0, z: A.nextZ() };
      S.doc.dictId = it.id; pend = null;
    }
    const maxW = it.maxW || it.size * 23;
    // se il testo è stato modificato a mano si riparte da quello, altrimenti dal testo dettato
    const raw = it.raw && wrap(it.raw, it.size, maxW) === it.text ? it.raw : String(it.text || '').replace(/\s*\n\s*/g, ' ').trim();
    const nraw = raw ? raw + ' ' + p : p;
    const text = wrap(nraw, it.size, maxW), m = R.measure(text, it.size);
    const n = A.finish({ ...it, text, raw: nraw, maxW, w: m.w, h: m.h });
    A.edit([{ id: n.id, a: n }]);
    render(); placeBox();
  }


  /* ---------- motore: riconoscimento vocale del browser (online, in tempo reale) ---------- */
  function webEngine() {
    let rec = null, want = false;
    return {
      name: 'Chrome/Edge (online)',
      start() {
        want = true;
        rec = new SR(); rec.lang = 'it-IT'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
        rec.onresult = e => {
          let it = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) addPhrase(r[0].transcript); else it += r[0].transcript;
          }
          interim = it; render();
        };
        rec.onerror = e => {
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { want = false; A.toast('Consenti l’uso del microfono per dettare'); }
          else if (e.error === 'network') { want = false; A.toast('Riconoscimento online non raggiungibile: uso Whisper offline'); S.set.dictEngine = 'whisper'; }
        };
        rec.onend = () => { if (want) { try { rec.start(); } catch (_) { } } else { if (interim) addPhrase(interim); interim = ''; finished(); } };
        rec.start();
      },
      stop() { want = false; try { rec && rec.stop(); } catch (_) { finished(); } }
    };
  }

  /* ---------- motore: Whisper nel browser (offline) ---------- */
  let wk = null, wSeq = 0, wReady = false;
  const wCb = new Map();
  let wkT = '';
  function worker() {
    const t = String(S.set.dictThreads || '2');
    // cambiato il numero di core nelle impostazioni: nuovo worker (il modello si ricarica dalla cache)
    if (wk && wkT !== t && !wCb.size) { wk.terminate(); wk = null; }
    if (wk) return wk;
    wkT = t;
    wk = new Worker('js/stt-worker.js?t=' + t, { type: 'module' });
    wk.onmessage = e => {
      const m = e.data;
      if (m.type === 'progress') { setStat(`Scarico il modello vocale: ${Math.round(m.loaded / m.total * 100)}% (una sola volta)`); return; }
      if (m.type === 'info') { wInfo = m; showEngine(); return; }
      const cb = wCb.get(m.id); if (cb) { wCb.delete(m.id); cb(m); }
    };
    wk.onerror = e => { for (const cb of wCb.values()) cb({ type: 'error', message: e.message || 'worker' }); wCb.clear(); wk.terminate(); wk = null; };
    return wk;
  }
  let wInfo = null;
  // In automatico: se il modello grande sulla scheda grafica trascrive più lento di 1,5 volte il parlato
  // (es. grafica integrata AMD: 27 s per 10 s), occupa la GPU e il disegno va a scatti. Si passa allora
  // per sempre al modello small sul processore, che lascia libera la grafica.
  let autoM = null;
  Store.kvGet('dictAuto').then(v => { if (v) autoM = v; }).catch(() => { });
  const modelFor = () => { const m = S.set.dictModel || 'auto'; return m === 'auto' ? autoM || 'auto' : m; };
  function wCall(msg) {
    return new Promise((res, rej) => {
      const id = ++wSeq;
      wCb.set(id, m => m.type === 'done' ? res(m) : rej(new Error(m.message)));
      worker().postMessage({ id, model: modelFor(), ...msg });
    });
  }
  // allucinazioni tipiche di Whisper sul silenzio
  const JUNK = /^(sottotitoli|grazie (per|a tutti)|amara\.org|\[.*\]|\(.*\)|musica|♪|\.+)$/i;
  let queue = Promise.resolve();
  // penna (o dito, mouse) appoggiata sul foglio, e momento in cui si è alzata
  let downN = 0, upAt = 0;
  stage.addEventListener('pointerdown', () => { downN++; }, true);
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { if (downN) { downN = 0; upAt = performance.now(); } }, true);
  async function penIdle() {
    const t0 = performance.now();
    while ((downN || performance.now() - upAt < 500) && performance.now() - t0 < 15000) await new Promise(r => setTimeout(r, 120));
  }
  function transcribe(audio) {
    pending++; render();
    queue = queue.then(async () => {
      try {
        await penIdle(); // mentre si scrive la frase aspetta: il disegno ha la precedenza
        const t0 = performance.now();
        const r = await wCall({ kind: 'run', audio, lang: 'italian' });
        let text = r.text;
        if (modelFor() === 'auto' && wInfo && wInfo.device === 'webgpu' && r.ms > audio.length / 16 * 1.5) {
          autoM = 'small-cpu'; Store.kvSet('dictAuto', autoM); wCall({ kind: 'load' }).catch(() => { });
          A.toast('La scheda grafica è lenta per il modello grande: passo al modello small sul processore, il disegno resta fluido');
        }
        wReady = true; Store.kvSet('dictReady', true);
        text = text.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').trim();
        if (text && !JUNK.test(text) && !/sottotitoli (a cura|creati)/i.test(text)) addPhrase(text);
        if (listening) setStat('Ascolto…'); else setStat(`Pronto · ultima frase in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
      } catch (e) { A.toast('Dettatura offline non riuscita: ' + e.message); setStat('Errore del modello vocale'); }
      pending--; render();
      if (!listening && !pending) finished();
    });
  }
  function whisperEngine() {
    let ctx = null, src = null, proc = null, stream = null, buf = [], len = 0, speech = false, quiet = 0, floor = 0.004;
    const RATE = 16000;
    function flush(force) {
      if (!len) return;
      const a = new Float32Array(len); let o = 0;
      for (const b of buf) { a.set(b, o); o += b.length; }
      buf = []; len = 0;
      if (speech || force) { if (a.length > RATE * 0.4) transcribe(a); }
      speech = false; quiet = 0;
    }
    return {
      name: 'Whisper (offline)',
      async start() {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        ctx = new AudioContext({ sampleRate: RATE });
        src = ctx.createMediaStreamSource(stream);
        proc = ctx.createScriptProcessor(4096, 1, 1);
        proc.onaudioprocess = e => {
          const d = new Float32Array(e.inputBuffer.getChannelData(0));
          let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i];
          const rms = Math.sqrt(s / d.length);
          meter.style.transform = `scaleX(${Math.min(1, rms * 12)})`;
          if (!speech) floor = floor * 0.95 + Math.min(rms, 0.05) * 0.05;
          const loud = rms > Math.max(0.012, floor * 3);
          buf.push(d); len += d.length;
          if (loud) { speech = true; quiet = 0; }
          else if (speech) quiet += d.length / RATE;
          else if (len > RATE * 1.5) { buf = buf.slice(-3); len = buf.reduce((a, b) => a + b.length, 0); } // silenzio: tiene solo l'ultimo pezzetto
          // pausa di ~0,7 s dopo il parlato, o frase lunghissima: si trascrive subito questo pezzo
          if (speech && (quiet > 0.7 || len > RATE * 25)) flush(false);
        };
        src.connect(proc); proc.connect(ctx.destination);
      },
      stop() {
        try { proc && proc.disconnect(); src && src.disconnect(); } catch (_) { }
        flush(true);
        if (stream) stream.getTracks().forEach(t => t.stop());
        if (ctx) ctx.close();
        meter.style.transform = 'scaleX(0)';
        if (!pending) finished();
      }
    };
  }

  /* ---------- avvio / arresto ---------- */
  function pickEngine() {
    const e = S.set.dictEngine || 'auto';
    if (e === 'web' && SR) return webEngine();
    if (e === 'whisper' || !SR || !navigator.onLine) return whisperEngine();
    // automatico: Whisper se il modello è già pronto (qualità e punteggiatura migliori),
    // altrimenti il riconoscimento online, mentre il modello si scarica in sottofondo
    if (wReady) return whisperEngine();
    preload();
    return webEngine();
  }
  let preloading = false;
  function preload() {
    if (preloading || wReady) return; preloading = true;
    wCall({ kind: 'load' }).then(() => { wReady = true; Store.kvSet('dictReady', true); A.toast('Modello vocale offline pronto'); showEngine(); })
      .catch(() => { }).finally(() => { preloading = false; });
  }
  function showEngine() {
    const e = S.set.dictEngine || 'auto';
    const name = e === 'web' ? 'Chrome/Edge online' : e === 'whisper' || wReady || !SR ? 'Whisper offline' : 'online, Whisper in arrivo';
    const dev = wInfo ? ` · ${wInfo.model === 'turbo' ? 'large-v3-turbo' : 'small'} ${wInfo.device === 'webgpu' ? 'GPU' : 'CPU'}` : '';
    $('#dEng').textContent = name + (name.includes('Whisper') ? dev : '');
  }
  async function start() {
    if (listening) return;
    endEdit();
    // il pannello non si apre: mentre si parla resta solo il riquadro nella nota.
    // Se il riquadro è fuori dallo schermo lo si porta dove si trova la penna, per vedere il testo.
    ensureSpot();
    const g = boxGeom(); if (g && g.off) bringHere();
    listening = true; keep = true; render(); setStat('Ascolto…');
    try { engine = pickEngine(); showEngine(); await engine.start(); }
    catch (e) {
      listening = false; engine = null; render();
      setStat('Microfono non disponibile');
      A.toast(e && e.name === 'NotAllowedError' ? 'Consenti l’uso del microfono per dettare' : 'Microfono non disponibile: ' + ((e && e.message) || e));
    }
  }
  function stop() {
    if (!listening) return;
    listening = false; render();
    setStat(pending ? 'Trascrivo…' : 'Pronto');
    if (engine) engine.stop();
  }
  function finished() { engine = null; render(); if (!listening && !pending) setStat('Pronto'); }

  /* push-to-talk: Ctrl+Shift tenuti premuti. Parte dopo un attimo (180 ms) solo se nel frattempo
     non arriva un altro tasto, così Ctrl+Shift+Z e le altre scorciatoie restano libere. */
  let armT = 0;
  const disarm = () => { clearTimeout(armT); armT = 0; };
  addEventListener('keydown', e => {
    const mod = e.key === 'Control' || e.key === 'Shift';
    if (mod && e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey) {
      if (!e.repeat && !ptt && !armT) armT = setTimeout(() => { armT = 0; ptt = true; start(); }, 180);
      return;
    }
    if (!mod) { disarm(); if (ptt) { ptt = false; stop(); } } // un'altra scorciatoia: niente dettatura
  }, true);
  addEventListener('keyup', e => {
    if (e.key !== 'Control' && e.key !== 'Shift') return;
    disarm();
    if (ptt) { ptt = false; stop(); }
  }, true);
  addEventListener('blur', () => { disarm(); if (ptt) { ptt = false; stop(); } });

  /* microfono della barra come interruttore: un tocco avvia la dettatura, un altro la ferma (senza pannello).
     Tenuto premuto (600 ms) apre o chiude il pannello: motore, stato, «Porta qui il riquadro». */
  const HOLD_MS = 600;
  let hold = null, noClick = 0;
  const micAt = e => e.target.closest && e.target.closest('#bDict');
  function toggleListen() { if (performance.now() < noClick) return; listening ? stop() : start(); }
  document.addEventListener('pointerdown', e => {
    const b = micAt(e);
    if (!b || e.button > 0 || hold) return;
    hold = { id: e.pointerId, b, t: setTimeout(() => { hold = null; noClick = performance.now() + 800; toggle(); }, HOLD_MS) };
  }, true);
  const holdEnd = e => { if (hold && e.pointerId === hold.id) { clearTimeout(hold.t); hold = null; } };
  // la barra che scorre manda pointerleave al pulsante: è un trascinamento, non una pressione lunga
  document.addEventListener('pointerleave', e => { if (hold && e.pointerId === hold.id && (e.target === hold.b || (!e.isTrusted && micAt(e) === hold.b))) holdEnd(e); }, true);
  document.addEventListener('pointerup', holdEnd, true);
  document.addEventListener('pointercancel', holdEnd, true);
  document.addEventListener('contextmenu', e => { if (micAt(e)) e.preventDefault(); }, true);

  // Programmi di dettatura esterni (es. Wispr Flow) scrivono incollando il testo: con il pannello
  // aperto (o durante la dettatura) il testo incollato finisce nel riquadro della dettatura.
  A.pasteText = txt => { if (el.hidden && !listening) return false; addPhrase(txt); return true; };
  Store.kvGet('dictReady').then(v => { if (v) wReady = true; }).catch(() => { });
  return { open, close, toggle, toggleListen, start, stop, preload, get listening() { return listening; }, get ready() { return wReady; }, get info() { return wInfo; }, _add: addPhrase, _transcribe: transcribe };
})();
window.D = D;
