# Stato del progetto – Inchiostro

Aggiornato: 11 dicembre 2026 (versione app `inchiostro-v30`, pubblicata)

## Fase attuale
App pubblicata e installabile (su Chrome), in uso quotidiano dall'utente. Lavoro concentrato sulle prestazioni con la nota reale e sulla dettatura.

## Fatto
- Testo: maniglie ai lati per la larghezza delle righe (v24), in alto e in basso per l'altezza (v25: si cerca la larghezza più stretta che sta in quelle righe).
- Strumenti: penna con pressione, pennarello, evidenziatore, gomma (tratto e precisa), lazo, testo, cornici/pagine, secchiello, forme intelligenti, preferiti.
- Foglio infinito, minimappa, zoom adattivo, carta e pattern, tema scuro.
- Libreria dei fogli (Ctrl+O) con quaderni, ricerca e anteprime.
- Import immagini, PDF e `.note`; export PNG, SVG, PDF, `.note`, backup.
- Scrittura a mano → testo offline (TrOCR).
- Prestazioni: tessere, pan/zoom via CSS, tratto incrementale, mipmap delle pagine PDF, palm rejection che non blocca le dita, indice spaziale a più livelli (apertura della nota reale da 57 s a 0,3 s).
- Zoom massimo mai sotto 100× la scala base (v12); zoom minimo che lascia sempre vedere tutta la nota (v20). Versione in fondo alla barra e service worker con `cache: 'reload'` (v13).
- Barra compatta, corta, che si trascina e si lancia con la penna, con inerzia e «tac» audio (v14-v15).
- **Dettatura** (v16-v19):
  - Ctrl+Shift tenuti (parte dopo 180 ms), oppure microfono della barra come interruttore (tocco = avvia/ferma, v23); il pannello non si apre durante la dettatura, solo con pressione lunga sul microfono.
  - **Un solo riquadro per nota** (`S.doc.dictId`, salvato con la nota), trascinabile, nato dove si trova la penna; ogni dettato si aggiunge lì, anche dopo chiusura del pannello o riapertura dell'app.
  - Whisper offline: in automatico prova large-v3-turbo sulla GPU; se trascrive più lento di 1,5× il parlato passa per sempre a small sul processore (`dictAuto`). Sulla GPU integrata AMD dell'utente il turbo impiegava 27 s per 10 s di parlato e il disegno scendeva a ~4 fps; small su CPU: 15 s, disegno fluido. Scelta manuale «Small sul processore» nelle impostazioni.
  - Pannello compatto senza testo: il dettato si vede solo nel riquadro della nota; «Porta qui il riquadro» se è fuori schermo (v22).
  - Whisper su 4 core del processore (v26): pagina isolata con COOP/COEP aggiunti dal service worker, attiva dalla seconda apertura. Misura: 13,3 s di parlato in 10 s (prima 19 s).
  - Riquadro con pulsanti matita (modifica sul testo continuo, a capo automatico) e copia negli appunti (v26); resta visibile dopo la dettatura finché non si tocca il foglio, e quando il testo dettato è selezionato.
  - Con il pannello aperto, il testo incollato (Wispr Flow scrive incollando) va nel riquadro invece di creare un testo nuovo (v19).

## Banco di prova sul PC dell'utente
- Schermo 1920×1080 al 125%, GPU AMD Radeon integrata; app installata da Chrome.
- La nota reale: 3351 tratti, 232k punti, unità adattiva ~1061.
- Misura: Playwright con `channel: 'chrome'`, copia della cartella IndexedDB di `pzero.github.io` (e della cache del modello vocale) in un profilo di prova fuori dal repository; file locali serviti con `ctx.route`; cancellare la cartella `Service Worker` del profilo, altrimenti risponde la cache. Per provare Whisper: frase parlata generata con la voce italiana di Windows.

## In corso
- Verifica dell'utente sulla v19: dettatura reale con Ctrl+Shift (microfono vero non provato), passaggio automatico al modello sul processore, incolla da Wispr Flow nel riquadro.
- Consiglio dato all'utente: usare un solo sistema di dettatura alla volta (Inchiostro o Wispr Flow), altrimenti la stessa frase può comparire due volte.

## Prossimi passi
1. Tratto in corso: ridisegnare solo la zona della punta invece di copiare tutto lo schermo.
2. Misurare pan, zoom e scrittura con penna e dita sulla nota reale.
3. Banner «Nuova versione disponibile» e `navigator.storage.persist()`.
4. Il workflow Pages è fallito due volte al primo tentativo (errore temporaneo «No artifacts named github-pages»): bastato `gh run rerun`; se si ripete, controllare `.github/workflows/pages.yml`.

## In pausa
- Artefatto Claude con la prima versione (non aggiornato).

Ultimo rilascio: v26 (dettatura su 4 core, modifica e copia del testo dettato), 11 dicembre 2026. v27 pubblicata: note vocali (pulsante nella barra, elenco per foglio con data e ora, ascolto, scarica .webm, elimina; nel database dell'app), Whisper su 2 core con impostazione 1/2/4 e frasi che aspettano la penna ferma (con 4 core il disegno si bloccava). Inoltre: con la modifica del testo aperta (il testo è tolto dalla nota fino alla fine) una nuova dettatura creava un secondo riquadro; ora dettatura e frasi chiudono prima la modifica. Nella nota reale dell'utente c'è già un secondo riquadro nato così. Da verificare sul PC: v26-v27 con microfono vero. v30 pubblicata: durata totale delle note vocali nel pannello. v29 pubblicata: «Copia tutto» delle trascrizioni in ordine cronologico. v28 pubblicata: trascrizione automatica delle note vocali in sottofondo (1 core, una alla volta; al primo avvio trascrive anche le 14 note già registrate, circa 15 minuti), icona col pennino (scelta dell'utente), barra a 470 px, README nuovo. Le 14 note vocali dell'utente sono state trascritte fuori dall'app (copia dei Blob dal profilo Chrome, Whisper small su 4 core: 12 min di audio in 6,5 min, qualità mediocre). Idea per dopo: inserire il testo di una nota vocale nel foglio; modello più preciso per le note lunghe (in app con Whisper o fuori con Buzz/whisper.cpp, modello grande). Il backup e l'esportazione .note non includono ancora le note vocali. Wispr Flow: l'utente non ha la licenza, quindi conta la dettatura di Inchiostro; alternativa online già presente: motore «Chrome/Edge (online)». L'utente conferma che le maniglie laterali (v24) funzionano. Da verificare: v20 (zoom minimo sulla nota reale), v22-v23 con microfono vero, v25. Visto nel testo dell'utente: Whisper che ripete «è una cosa che» molte volte; possibile filtro anti-ripetizioni se succede spesso. Il popup «Meeting detected / Start Notetaker» è di un altro programma (rileva il microfono usato da Chrome), non di Inchiostro. Proposta in sospeso: testo incollato da Wispr sempre nel riquadro della dettatura, anche a pannello chiuso. L'utente chiede se l'app funziona su iPad: mai provata (limiti probabili: Whisper pesante per Safari, niente sincronizzazione tra dispositivi).
