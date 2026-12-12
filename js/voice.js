'use strict';
/* Note vocali: registrazioni dei propri pensieri legate al foglio aperto.
   - Pulsante «Note vocali» nella barra: apre il pannello con l'elenco (data e ora, durata) e il pulsante Registra.
   - Formato: WebM/Opus a 32 kbit/s (circa 14 MB l'ora), lo stesso che Chrome registra in modo nativo.
   - Dove: nel database dell'app sul disco del PC (IndexedDB nel profilo di Chrome, negozio kv, chiave
     «audio|<foglio>|<id>»; Chrome tiene i Blob come file a parte). Salvate anche durante la registrazione
     (ogni 60 s), così una chiusura improvvisa non fa perdere tutto.
   - Ogni nota si ascolta, si scarica come file .webm (per altri programmi, es. trascrizione) o si elimina.
   - La registrazione continua anche col pannello chiuso: il pulsante della barra resta rosso.
   - Trascrizione automatica in sottofondo (impostazione «voiceAuto», attiva di base): una nota alla volta,
     dalla più vecchia, con Whisper small su UN solo core del processore, in un worker separato da quello della
     dettatura. Non tocca la registrazione (il codificatore è del browser, fuori dalla pagina) e lascia liberi gli
     altri core per disegno e sistema. Il testo si salva a parte (chiave «…|t»): l'audio non si riscrive. */
const V = (() => {
  const $ = s => document.querySelector(s), S = A.S;
  const el = document.createElement('div');
  el.id = 'voice'; el.className = 'panel'; el.hidden = true;
  el.innerHTML = `<div class="vh"><b>Note vocali</b><span id="vDoc" class="vdoc"></span><span style="flex:1"></span>
      <button class="ib" id="vClose" title="Chiudi (la registrazione continua)"><svg><use href="#i-x"/></svg></button></div>
    <div class="vrec"><button id="vRec" class="vbtn"><i></i><span>Registra</span></button>
      <span id="vTime" class="vtime"></span><div id="vMeter" class="dmeter"><i></i></div>
      <button class="btn" id="vCopyAll" title="Copia in un solo testo tutte le trascrizioni del foglio, dalla più vecchia alla più recente">Copia tutto</button></div>
    <div id="vSum" class="vsum" hidden></div>
    <div id="vList" class="vlist"></div>
    <small class="vinfo">Salvate sul disco di questo PC, nel database dell'app, insieme al foglio (WebM/Opus, circa 14 MB l'ora). Con <b>Scarica</b> ottieni il file .webm.</small>`;
  document.body.appendChild(el);
  const recB = $('#vRec'), timeEl = $('#vTime'), listEl = $('#vList'), meter = $('#vMeter i');
  $('#vClose').onclick = () => close();
  // tutte le trascrizioni del foglio in un solo testo, in ordine cronologico, ognuna con data e ora
  $('#vCopyAll').onclick = async () => {
    if (!S.doc) return;
    const list = (await Store.audioList(S.doc.id)).sort((a, b) => a.at - b.at);
    const texts = await Store.audioTexts(S.doc.id);
    const parts = list.map(r => ({ r, t: texts.get(r.id) })).filter(x => x.t && x.t.text).map(x => `[${fmtAt(x.r.at)}]\n${x.t.text}`);
    if (!parts.length) { A.toast('Nessuna trascrizione ancora pronta in questo foglio'); return; }
    const missing = list.length - parts.length;
    await copyText(parts.join('\n\n'), `Copiate ${parts.length} trascrizioni` + (missing ? ` (${missing} non ancora pronte)` : ''));
  };

  let rec = null; // registrazione in corso: { mr, stream, ctx, chunks, id, doc, at, t0, timer, lastSave }
  const urls = [];

  function open() { el.hidden = false; render(); pump(); }
  function close() { el.hidden = true; clearUrls(); listEl.innerHTML = ''; }
  function toggle() { el.hidden ? open() : close(); }
  function clearUrls() { while (urls.length) URL.revokeObjectURL(urls.pop()); }

  const two = n => String(n).padStart(2, '0');
  const fmtDur = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + two(m) : m) + ':' + two(s % 60); };
  const fmtAt = t => new Date(t).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fmtSize = b => b > 1e6 ? (b / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' kB';
  const fileName = r => { const d = new Date(r.at); return `nota-vocale-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.webm`; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  async function render() {
    paintRec();
    if (el.hidden || !S.doc) return;
    $('#vDoc').textContent = '· ' + (S.doc.title || 'Senza titolo');
    const docId = S.doc.id;
    let list = [];
    try { list = await Store.audioList(docId); } catch (e) { A.toast('Non riesco a leggere le note vocali: ' + e.message); }
    if (el.hidden || !S.doc || S.doc.id !== docId) return;
    list.sort((a, b) => b.at - a.at);
    let texts = new Map();
    try { texts = await Store.audioTexts(docId); } catch (_) { }
    if (el.hidden || !S.doc || S.doc.id !== docId) return;
    clearUrls();
    // riepilogo: quante note, durata totale e spazio occupato (la nota in registrazione non conta finché non è chiusa)
    const done = list.filter(r => !(rec && rec.id === r.id));
    const sumEl = $('#vSum');
    sumEl.hidden = !done.length;
    if (done.length) {
      const tot = done.reduce((s, r) => s + (r.dur || 0), 0), size = done.reduce((s, r) => s + (r.size || (r.blob && r.blob.size) || 0), 0);
      sumEl.innerHTML = `<b>${fmtDur(tot)}</b> in tutto · ${done.length} ${done.length === 1 ? 'nota' : 'note'} · ${fmtSize(size)}`;
    }
    if (!list.length) { listEl.innerHTML = '<p class="vempty">Nessuna nota vocale in questo foglio. Premi <b>Registra</b> e parla.</p>'; return; }
    listEl.innerHTML = list.map(r => {
      const live = rec && rec.id === r.id;
      return `<div class="vitem${live ? ' live' : ''}" data-id="${esc(r.id)}">
        <div class="vmeta"><b>${esc(fmtAt(r.at))}</b><span>${live ? 'in registrazione…' : fmtDur(r.dur) + ' · ' + fmtSize(r.size || (r.blob && r.blob.size) || 0)}</span></div>
        ${live ? '' : `<audio controls preload="none"></audio>
        ${txtHtml(r, texts.get(r.id))}
        <div class="vacts">${texts.get(r.id) && texts.get(r.id).text ? '<button class="btn" data-a="cp" title="Copia il testo trascritto">Copia testo</button>' : ''}<button class="btn" data-a="dl" title="Scarica il file .webm">Scarica</button><button class="btn danger" data-a="del" title="Elimina la nota vocale">Elimina</button></div>`}</div>`;
    }).join('');
    for (const r of list) {
      const row = listEl.querySelector(`[data-id="${CSS.escape(r.id)}"]`); if (!row || !r.blob) continue;
      const au = row.querySelector('audio');
      if (au) {
        const u = URL.createObjectURL(r.blob); urls.push(u); au.src = u;
        // WebM registrato da Chrome non dichiara la durata: la si scopre saltando in fondo, poi si torna all'inizio
        au.addEventListener('loadedmetadata', () => { if (au.duration === Infinity) { au.currentTime = 1e9; au.addEventListener('timeupdate', () => { au.currentTime = 0; }, { once: true }); } }, { once: true });
      }
      const dl = row.querySelector('[data-a="dl"]');
      if (dl) dl.onclick = () => { const u = URL.createObjectURL(r.blob), a = document.createElement('a'); a.href = u; a.download = fileName(r); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
      const cp = row.querySelector('[data-a="cp"]');
      if (cp) cp.onclick = () => copyText((texts.get(r.id) || {}).text || '');
      const del = row.querySelector('[data-a="del"]');
      if (del) del.onclick = () => A.confirmBox('Eliminare la nota vocale?', `${fmtAt(r.at)} · ${fmtDur(r.dur)}. Non si può recuperare.`, [['Elimina', async () => { await Store.audioDel(r.doc, r.id); render(); }, 'danger']]);
    }
  }

  function txtHtml(r, t) {
    if (t && t.text) return `<div class="vtxt">${esc(t.text)}</div>`;
    if (t && t.empty) return '<div class="vstate">Nessuna parola riconosciuta</div>';
    if (!S.set.voiceAuto) return '';
    const st = tState.get(r.id);
    return `<div class="vstate">${st === 'work' ? '<i class="vspin"></i> Trascrivo…' : st === 'err' ? 'Trascrizione non riuscita (riprovo alla prossima apertura)' : 'In coda per la trascrizione'}</div>`;
  }
  async function copyText(txt, msg) {
    let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (_) { }
    if (!ok) { const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;left:-9999px;opacity:0'; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (_) { } ta.remove(); }
    A.toast(ok ? (msg || 'Testo della nota copiato negli appunti') : 'Non riesco a copiare negli appunti');
  }

  /* ---------- trascrizione in sottofondo ---------- */
  const tState = new Map(); // id → 'work' | 'err'
  let tw = null, tSeq = 0, tBusy = false, tIdle = 0;
  const tCb = new Map();
  function tWorker() {
    clearTimeout(tIdle);
    if (tw) return tw;
    tw = new Worker('js/stt-worker.js?t=1', { type: 'module' }); // un solo core: il resto del PC resta libero
    tw.onmessage = e => { const cb = tCb.get(e.data.id); if (cb) { tCb.delete(e.data.id); cb(e.data); } };
    tw.onerror = e => { for (const cb of tCb.values()) cb({ type: 'error', message: e.message || 'worker' }); tCb.clear(); tw.terminate(); tw = null; };
    return tw;
  }
  const tCall = msg => new Promise((res, rej) => { const id = ++tSeq; tCb.set(id, m => m.type === 'done' ? res(m) : rej(new Error(m.message))); tWorker().postMessage({ id, model: 'small-cpu', ...msg }); });
  const JUNK = /^(sottotitoli|grazie (per|a tutti)|amara\.org|\[.*\]|\(.*\)|musica|♪|\.+)$/i;
  async function pump() {
    if (tBusy || !S.set.voiceAuto) return;
    tBusy = true;
    try {
      for (;;) {
        if (!S.set.voiceAuto) break;
        const all = (await Store.audioListAll()).sort((a, b) => a.at - b.at);
        let next = null;
        for (const r of all) {
          if ((rec && rec.id === r.id) || tState.get(r.id) === 'err') continue;
          if (!(await Store.audioTextGet(r.doc, r.id))) { next = r; break; }
        }
        if (!next) break;
        tState.set(next.id, 'work'); if (!el.hidden) render();
        try {
          // decodifica direttamente a 16 kHz (fuori dalla pagina), poi Whisper nel worker
          const buf = await next.blob.arrayBuffer();
          const pcm = (await new OfflineAudioContext(1, 1, 16000).decodeAudioData(buf)).getChannelData(0);
          const out = await tCall({ kind: 'run', audio: pcm, lang: 'italian' });
          const text = String(out.text || '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
          await Store.audioTextPut(next.doc, next.id, JUNK.test(text) || !text ? { empty: true, at: Date.now() } : { text, at: Date.now(), model: 'whisper-small' });
          tState.delete(next.id);
        } catch (e) { tState.set(next.id, 'err'); }
        if (!el.hidden) render();
      }
    } catch (_) { }
    tBusy = false;
    // modello in memoria solo finché serve: un minuto senza lavoro e il worker si chiude
    clearTimeout(tIdle); tIdle = setTimeout(() => { if (!tBusy && tw) { tw.terminate(); tw = null; } }, 60000);
  }

  function paintRec() {
    const on = !!rec;
    recB.classList.toggle('on', on);
    recB.querySelector('span').textContent = on ? 'Ferma e salva' : 'Registra';
    timeEl.textContent = on ? fmtDur((performance.now() - rec.t0) / 1000) : '';
    const b = document.getElementById('bVoice'); if (b) b.classList.toggle('on', on);
    if (!on) meter.style.transform = 'scaleX(0)';
  }

  recB.onclick = () => rec ? stop() : start();

  async function save(final) {
    if (!rec || !rec.chunks.length) return;
    const blob = new Blob(rec.chunks, { type: rec.mime });
    const r = { id: rec.id, doc: rec.doc, at: rec.at, dur: (performance.now() - rec.t0) / 1000, mime: rec.mime, size: blob.size, blob, partial: !final };
    try { await Store.audioPut(r); } catch (e) { A.toast('Nota vocale non salvata: ' + e.message); }
  }

  async function start() {
    if (rec || !S.doc) return;
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { A.toast(e && e.name === 'NotAllowedError' ? 'Consenti l’uso del microfono per registrare' : 'Microfono non disponibile: ' + ((e && e.message) || e)); return; }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : {});
    rec = { mr, stream, chunks: [], id: G.uid(), doc: S.doc.id, at: Date.now(), t0: performance.now(), mime: mr.mimeType || mime || 'audio/webm', lastSave: performance.now() };
    // livello del microfono
    try {
      const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      const d = new Float32Array(an.fftSize); rec.ctx = ctx;
      const tick = () => { if (!rec || rec.ctx !== ctx) return; if (el.hidden) { setTimeout(tick, 500); return; } an.getFloatTimeDomainData(d); let s = 0; for (const v of d) s += v * v; meter.style.transform = `scaleX(${Math.min(1, Math.sqrt(s / d.length) * 12)})`; requestAnimationFrame(tick); };
      tick();
    } catch (_) { }
    mr.ondataavailable = e => {
      if (!e.data || !e.data.size || !rec) return;
      rec.chunks.push(e.data);
      if (performance.now() - rec.lastSave > 60000) { rec.lastSave = performance.now(); save(false); }
    };
    mr.onstop = async () => {
      await save(true);
      const r = rec; rec = null;
      try { r.ctx && r.ctx.close(); } catch (_) { }
      paintRec(); render();
      A.toast('Nota vocale salvata');
      pump();
    };
    mr.start(1000);
    rec.timer = setInterval(paintRec, 500);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    paintRec(); render();
  }
  function stop() {
    if (!rec) return;
    clearInterval(rec.timer);
    rec.stream.getTracks().forEach(t => t.stop());
    if (rec.mr.state !== 'inactive') rec.mr.stop();
  }

  // cambio di foglio: l'elenco segue il foglio aperto (la registrazione in corso resta in quello dove è nata)
  { const prev = A.onDoc; A.onDoc = (...a) => { if (prev) prev(...a); if (!el.hidden) render(); }; }
  addEventListener('pagehide', () => { if (rec) save(false); });
  // all'avvio, dopo un po', le note non ancora trascritte (es. registrate prima di questa versione)
  setTimeout(pump, 8000);

  return { open, close, toggle, start, stop, pump, get recording() { return !!rec; } };
})();
window.V = V;
