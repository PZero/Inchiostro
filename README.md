# Inchiostro: appunti a mano libera (PWA per Windows, penna e touch)

Foglio infinito per penna attiva e dita, con pagine-cornice, esportazione PDF e salvataggio locale.
Nessuna dipendenza da server: sono file statici, funzionano offline dopo il primo caricamento.

## Struttura

```
index.html              app (markup)
css/app.css             stile
js/geom.js              geometria: smoothing Catmull-Rom, hit-test, trasformazioni, riconoscimento forme
js/store.js             IndexedDB (docs, items, kv) con ripiego in memoria
js/render.js            rendering canvas: carta, pattern, pagine, tratti, evidenziatore, testo, immagini
js/app.js               core: input penna/dita/mouse, palm rejection, strumenti, undo/redo, autosalvataggio
js/ui.js                interfaccia: strumenti, preferiti, pagine, libreria, import/export, impostazioni, PWA
js/dictate.js           dettatura vocale (Ctrl+Spazio) e pulsante microfono
js/stt-worker.js         Whisper nel browser per la dettatura, in un Web Worker
js/htr-worker.js        riconoscimento della scrittura a mano in un Web Worker (offline)
vendor/                 jsPDF 2.5.2, pdf.js 3.11.174, transformers.js 3.8.1 + ONNX Runtime WASM (locali)
models/                 TrOCR small handwritten quantizzato (Xenova/trocr-small-handwritten, ~68 MB)
manifest.webmanifest    installabilità, window-controls-overlay, scorciatoia, apertura dei file .note
sw.js                   service worker offline-first
icons/                  icone 192/512 e maskable
```

## Pubblicare (serve HTTPS)

Qualsiasi hosting statico va bene. Tre strade semplici:

- **GitHub Pages**: crea un repository, carica il contenuto di questa cartella, poi
  Settings › Pages › Deploy from branch › `main` / root. L'app sarà su `https://<utente>.github.io/<repo>/`.
- **Netlify / Cloudflare Pages**: trascina la cartella nella pagina "Deploy" (drag & drop).
- **Azure Static Web Apps**: utile se usi già Microsoft 365 / Azure.

Prova in locale: `python -m http.server 8080` e apri `http://localhost:8080` (localhost vale come contesto sicuro).

## Installare su Windows

Apri l'URL in Edge o Chrome, poi premi il pulsante **Installa** (icona in alto a destra nell'app),
oppure usa il menu del browser › App › Installa. L'app compare nel menu Start e nella barra delle
applicazioni, con la barra del titolo integrata (Window Controls Overlay).
Dopo l'installazione, i file `.note` si aprono con doppio clic da Esplora file.

## Aggiornare

Modifica i file e incrementa `APP_VERSION` in `js/version.js`: i client scaricano la nuova versione al
successivo avvio.

## Dove sono i dati

- Ogni tratto viene salvato in IndexedDB nel profilo del browser (per sito).
- **Ctrl+S** salva il foglio in un file `.note` scelto da te (es. una cartella di OneDrive) e
  dalle volte successive sovrascrive lo stesso file.
- Esporta › Backup di tutti i fogli crea un unico `.json` da reimportare su un altro PC.

## Limiti noti

- Il PDF esportato è raster (circa 200 dpi), non vettoriale; per il vettoriale usa SVG.
- Scrittura a mano in testo: seleziona col lazo e premi «In testo». Gira interamente sul PC
  (TrOCR in WebAssembly). Il modello è addestrato su scrittura inglese: con accenti, corsivo
  molto legato o lettere ambigue (l/I) può sbagliare; il testo si corregge prima di confermare.
  Il modello si scarica dal sito alla prima conversione (o da Impostazioni › Scarica ora) e
  resta in una cache separata, che non si svuota con gli aggiornamenti dell'app.
- Su schermi senza penna, attiva Impostazioni › "Disegna con il dito".

## Pubblicazione automatica

Ogni push su `main` pubblica l'app su GitHub Pages tramite `.github/workflows/pages.yml`
(Settings › Pages › Source: **GitHub Actions**). Indirizzo: `https://pzero.github.io/Inchiostro/`.
