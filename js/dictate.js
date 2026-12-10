'use strict';
/* Dettatura ("sbobinamento"): racconti gli appunti a voce e il testo finisce nella nota.
   - Tieni premuto Ctrl+Spazio per parlare (push-to-talk), oppure usa il pulsante microfono.
   - Motori: Whisper nel browser (offline, punteggiatura, ottima qualità con WebGPU)
     oppure il riconoscimento vocale di Chrome/Edge (online, testo in tempo reale).
   - Il testo dettato diventa un oggetto di testo della nota: si salva e resta lì. */
const D = (() => {
  const $ = s => document.querySelector(s), S = A.S;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- pannello ---------- */
  const el = document.createElement('div');
  el.id = 'dict'; el.className = 'panel'; el.hidden = true;
  el.innerHTML = `<div class="dh"><b>Dettatura</b><span id="dEng" class="dEng"></span><span style="flex:1"></span>
      <button class="ib" id="dNew" title="Nuovo blocco di testo"><svg><use href="#i-text"/></svg></button>
      <button class="ib" id="dClose" title="Chiudi (il testo resta nella nota)"><svg><use href="#i-x"/></svg></button></div>
    <div id="dText" class="dtext" aria-live="polite"></div>
    <div class="df"><button id="dMic" class="dmic" title="Avvia / ferma l'ascolto"><svg><use href="#i-mic"/></svg></button>
      <div class="dstat"><span id="dStat">Pronto</span><small>Tieni premuto <kbd>Ctrl</kbd>+<kbd>Spazio</kbd> mentre parli, oppure tocca il microfono</small></div>
      <div id="dMeter" class="dmeter"><i></i></div></div>`;
  document.body.appendChild(el);
  const tEl = $('#dText'), stEl = $('#dStat'), micEl = $('#dMic'), meter = $('#dMeter i');

  let block = null;          // oggetto di testo in cui finisce la dettatura corrente
  let interim = '';          // testo provvisorio (non ancora definitivo)
  let listening = false, ptt = false, engine = null, pending = 0;

  function open() { el.hidden = false; showEngine(); render(); }
  function close() { stop(); el.hidden = true; block = null; interim = ''; }
  function toggle() { el.hidden ? open() : close(); }
  $('#dClose').onclick = close;
  $('#dNew').onclick = () => { block = null; interim = ''; render(); A.toast('Il prossimo testo andrà in un nuovo blocco'); };
  micEl.onclick = () => listening ? stop() : start();

  function setStat(s) { stEl.textContent = s; }
  function render() {
    const txt = block ? (S.byId.get(block.id) ? block.raw : '') : '';
    tEl.innerHTML = (txt ? esc(txt) : (interim || pending ? '' : '<span class="ph">Il testo che detti comparirà qui e nella nota.</span>'))
      + (interim ? ` <span class="int">${esc(interim)}</span>` : '')
      + (pending ? ` <span class="int">…</span>` : '');
    tEl.scrollTop = tEl.scrollHeight;
    micEl.classList.toggle('on', listening);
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
  function addPhrase(p) {
    p = tidy(p);
    if (!p) return;
    const z = S.view.z, [W, H] = A.viewSize();
    if (!block || !S.byId.get(block.id)) {
      const size = S.opts.text.size / z, maxW = 560 / z;
      const [x, y] = A.toW(Math.max(80, W / 2 - 280), H * 0.22);
      block = { id: G.uid(), x, y, size, maxW, raw: '', color: S.opts.text.color };
    }
    block.raw = block.raw ? block.raw + ' ' + p : p;
    const text = wrap(block.raw, block.size, block.maxW), m = R.measure(text, block.size);
    const old = S.byId.get(block.id);
    const it = A.finish({ id: block.id, type: 'text', text, size: block.size, color: block.color, x: old ? old.x : block.x, y: old ? old.y : block.y, w: m.w, h: m.h, rot: old ? old.rot : 0, z: old ? old.z : A.nextZ() });
    A.edit([{ id: it.id, a: it }]);
    render();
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
  function worker() {
    if (wk) return wk;
    wk = new Worker('js/stt-worker.js', { type: 'module' });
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
  function wCall(msg) {
    return new Promise((res, rej) => {
      const id = ++wSeq;
      wCb.set(id, m => m.type === 'done' ? res(m.text) : rej(new Error(m.message)));
      worker().postMessage({ id, model: S.set.dictModel || 'auto', ...msg });
    });
  }
  // allucinazioni tipiche di Whisper sul silenzio
  const JUNK = /^(sottotitoli|grazie (per|a tutti)|amara\.org|\[.*\]|\(.*\)|musica|♪|\.+)$/i;
  let queue = Promise.resolve();
  function transcribe(audio) {
    pending++; render();
    queue = queue.then(async () => {
      try {
        const t0 = performance.now();
        let text = await wCall({ kind: 'run', audio, lang: 'italian' });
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
    if (el.hidden) open();
    listening = true; render(); setStat('Ascolto…');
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

  /* push-to-talk: Ctrl+Spazio tenuto premuto (prima degli altri gestori della tastiera) */
  addEventListener('keydown', e => {
    if (e.code === 'Space' && (e.ctrlKey || e.metaKey) && !e.altKey) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat && !ptt) { ptt = true; start(); }
    }
  }, true);
  const release = e => { if (ptt && (e.code === 'Space' || e.key === 'Control' || e.key === 'Meta')) { ptt = false; e.preventDefault && e.preventDefault(); stop(); } };
  addEventListener('keyup', release, true);
  addEventListener('blur', () => { if (ptt) { ptt = false; stop(); } });

  Store.kvGet('dictReady').then(v => { if (v) wReady = true; }).catch(() => { });
  return { open, close, toggle, start, stop, preload, get ready() { return wReady; }, get info() { return wInfo; }, _add: addPhrase, _transcribe: transcribe };
})();
window.D = D;
