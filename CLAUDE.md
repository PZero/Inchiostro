# Inchiostro – contesto del progetto

PWA per prendere appunti a mano libera su PC Windows con penna e touch: foglio infinito, pagine-cornice, esportazione PDF, salvataggio locale, funziona offline. Lingua di lavoro: italiano (interfaccia, documenti, commit).

## Link
- App pubblicata (GitHub Pages): https://pzero.github.io/Inchiostro/
- Repository PUBBLICO `PZero/Inchiostro`, ramo `main`: ogni push su `main` ripubblica l'app (`.github/workflows/pages.yml`).

## Architettura (file statici, nessun server, nessun build)
- `index.html` markup e icone SVG · `css/app.css` stile.
- `js/geom.js` geometria (Catmull-Rom, hit-test, forme, `interpRange`, geometria dei tratti con cerchi solo agli estremi e nelle curve strette).
- `js/store.js` IndexedDB (docs, items, kv) con ripiego in memoria.
- `js/render.js` carta, pattern, tratti, evidenziatore, testo, immagini (mipmap e versioni scure precalcolate per le pagine PDF).
- `js/app.js` core: input penna/dita/mouse, palm rejection, strumenti, undo/redo, autosalvataggio, rendering.
- `js/ui.js` interfaccia: barra, preferiti, pagine, libreria, import/export, impostazioni, PWA, scrittura a mano → testo.
- `js/dictate.js` dettatura (Ctrl+Shift tenuti premuti, riquadro trascinabile) · `js/stt-worker.js` Whisper nel browser.
- `js/htr-worker.js` riconoscimento della scrittura a mano (TrOCR, modello in `models/`).
- `vendor/` jsPDF, pdf.js, transformers.js + ONNX Runtime WASM · `js/version.js` versione dell'app · `sw.js` service worker offline-first (scarica con `cache: 'reload'` per non mettere in cache file vecchi).

## Prestazioni (decisioni importanti, non rimetterle in discussione senza misure)
- Inchiostro disegnato in **tessere bitmap** 256 px (cache LRU 240): una modifica ridisegna solo le tessere toccate, i nuovi tratti in cima si aggiungono senza ridisegnare.
- **Pan e zoom via trasformazione CSS** dei canvas, ridisegno vero a gesto fermo (140 ms) o con più di 1/5 di schermo scoperto.
- Tratto in corso **incrementale**: la parte definitiva è cotta su un canvas di appoggio, a ogni frame si ridisegna solo la coda.
- Canvas trasparenti vuoti nascosti (`visibility: hidden`) per non pesare sul compositore.
- **Indice spaziale a più livelli** (celle 512·8^l): ogni elemento sta nel livello adatto alla sua grandezza. Con lo zoom adattivo i tratti sono enormi in coordinate del foglio: con una griglia unica la nota reale impiegava 57 s ad aprirsi.
- Banco di prova: la nota reale dell'utente (3351 tratti, 232k punti, scala adattiva ~1061) sul suo PC, schermo 1920×1080 al 125%, app installata da Chrome; in cloud si usava una copia più piccola a 1920×1200 al 250%. Gli script Playwright vanno lanciati con `serviceWorkers: 'block'`, altrimenti usano la versione in cache.

## Regole
- **A ogni rilascio** aggiorna `APP_VERSION` in `js/version.js` (`inchiostro-vN`): la usano il service worker (nome della cache) e l'etichetta in fondo alla barra. Altrimenti l'app installata non si aggiorna.
- Modelli: TrOCR servito dall'app (`models/`); Whisper scaricato da Hugging Face al primo uso e tenuto nella cache del browser.
- Il repository è pubblico: niente dati personali, percorsi locali, chiavi o note dell'utente (i file `.note` di prova restano fuori).

## Metodo di lavoro
- A inizio sessione leggi `docs/STATO.md` (e `docs/DOMANDE-APERTE.md` se serve). Decisioni in `docs/DECISIONI.md`.
- Comandi: `/stato` dopo `/clear`; `/fine-sessione` per aggiornare i documenti, il CHANGELOG e fare commit e push; `/fine-sessione-light` per aggiornare solo i documenti locali (poi l'utente digita `/clear`).
- Avvio locale: `.claude/launch.json` (server statico su http://127.0.0.1:8790).
