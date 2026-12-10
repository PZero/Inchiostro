# Stato del progetto – Inchiostro

Aggiornato: 10 dicembre 2026 (versione app `inchiostro-v19`)

## Fase attuale
App pubblicata e installabile (su Chrome), in uso quotidiano dall'utente. Lavoro concentrato sulle prestazioni con la nota reale e sulla dettatura.

## Fatto
- Strumenti: penna con pressione, pennarello, evidenziatore, gomma (tratto e precisa), lazo, testo, cornici/pagine, secchiello, forme intelligenti, preferiti.
- Foglio infinito, minimappa, zoom adattivo, carta e pattern, tema scuro.
- Libreria dei fogli (Ctrl+O) con quaderni, ricerca e anteprime.
- Import immagini, PDF e `.note`; export PNG, SVG, PDF, `.note`, backup.
- Scrittura a mano → testo offline (TrOCR).
- Dettatura: microfono e Ctrl+Shift; Whisper offline o riconoscimento online di Chrome/Edge.
- Prestazioni: tessere, pan/zoom via CSS, tratto incrementale, mipmap delle pagine PDF, palm rejection che non blocca le dita.
- **v11**: indice spaziale a più livelli. Con lo zoom adattivo i tratti sono enormi in coordinate del foglio e coprivano migliaia di celle: l'apertura della nota reale passa da 57 s a 0,3 s (misurato sul PC dell'utente con una copia dei suoi dati).
- **v12**: lo zoom massimo non scende mai sotto 100× la scala base: prima era legato alla scala adattiva attuale e non si potevano più rileggere appunti scritti a una scala più fine.
- **v13**: versione in uso in fondo alla barra; il service worker scarica con `cache: 'reload'`. La v12 dell'utente era rimasta con l'app.js della v11 perché l'aggiornamento era partito entro i 10 minuti di cache HTTP di GitHub Pages.
- **v14**: barra compatta (pulsanti 38 px) che si trascina e si lancia con la penna, con inerzia e «tac» audio (Web Audio, disattivabile).
- **v15**: barra corta (max 420 px verticale, 560 px orizzontale) con sfumature sui bordi dove ci sono strumenti nascosti: nella v14 la barra compatta entrava tutta nello schermo e non c'era niente da scorrere.
- **v16**: dettatura con Ctrl+Shift tenuti (parte dopo 180 ms se non arriva un altro tasto); riquadro tratteggiato dove si trova la penna, trascinabile, che accoglie tutta la dettatura finché non si chiede un nuovo blocco.
- **v19**: il «secondo riquadro» era un testo incollato da Wispr Flow (incolla con Ctrl+V); ora, a pannello aperto, l'incolla di testo va nel riquadro della dettatura.
- **v18**: la lentezza durante la dettatura era Whisper large-v3-turbo sulla GPU integrata AMD (27 s per 10 s di parlato, pan a 200-250 ms per fotogramma). In automatico si passa a small sul processore (15 s, pan a 17 ms); small su GPU dà testo ripetuto.
- **v17**: un solo riquadro di dettatura per nota (`S.doc.dictId`, salvato con la nota). Prima chiudere il pannello (anche col microfono della barra, che apre e chiude) faceva dimenticare il riquadro.

## Banco di prova sul PC dell'utente
- Schermo 1920×1080 al 125%, GPU AMD Radeon integrata; app installata da Chrome.
- La nota reale dell'utente: 3351 tratti, 232k punti, unità adattiva ~1061, zoom 0,0016.
- Misura: Playwright con `channel: 'chrome'`, copia della cartella IndexedDB di `pzero.github.io` in un profilo di prova (fuori dal repository), file locali serviti con `ctx.route`; cancellare la cartella `Service Worker` del profilo di prova, altrimenti risponde la cache.

## In corso
- Verifica dell'utente sulla v17: dettatura con Ctrl+Shift e riquadro (microfono vero non provato); zoom spinto sugli appunti piccoli, barra che scorre con la penna (sensazione e volume del «tac»); con penna e dita anche pan, zoom, scrittura, gomma, lazo (usano la stessa ricerca, attesi anch'essi più veloci, ma non misurati).
- Verifica della dettatura con voce reale.

## Prossimi passi
1. Misurare pan, zoom e scrittura con la nota reale sul PC (script con gesti simulati).
2. Tratto in corso: ridisegnare solo la zona della punta invece di copiare tutto lo schermo.
3. Banner «Nuova versione disponibile» e `navigator.storage.persist()`.

## In pausa
- Artefatto Claude con la prima versione (non aggiornato).
