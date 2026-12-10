# Stato del progetto – Inchiostro

Aggiornato: 10 dicembre 2026 (versione app `inchiostro-v10`)

## Fase attuale
App pubblicata e installabile, in uso quotidiano dall'utente. Lavoro concentrato su prestazioni con note grandi e su nuove funzioni (dettatura).

## Fatto
- Strumenti: penna con pressione, pennarello, evidenziatore, gomma (tratto e precisa), lazo, testo, cornici/pagine, secchiello, forme intelligenti, preferiti.
- Foglio infinito, minimappa, zoom adattivo, carta e pattern, tema scuro.
- Libreria dei fogli (Ctrl+O) con quaderni, ricerca e anteprime.
- Import immagini, PDF e `.note`; export PNG, SVG, PDF, `.note`, backup.
- Scrittura a mano → testo offline (TrOCR).
- Dettatura: pulsante microfono e Ctrl+Spazio; Whisper offline (turbo con WebGPU, small su CPU) o riconoscimento di Chrome/Edge online; il testo diventa un oggetto della nota.
- Prestazioni: tessere, pan/zoom via CSS, tratto incrementale, mipmap delle pagine PDF, palm rejection che non blocca più le dita.

## In corso
- Verifica sul PC dell'utente che pan col dito, zoom e scrittura siano fluidi con la nota reale (in cloud: gesto da 3,7 s a ~0,7–1 s).
- Verifica della dettatura con voce reale, WebGPU e motore online (non testabili in cloud).

## Prossimi passi
1. Se il pan è ancora lento sul PC: pannello di diagnostica nell'app (tempi per fase, versione, GPU).
2. Tratto in corso: ridisegnare solo la zona della punta invece di copiare tutto lo schermo (costo alto su schermi 2,5x).
3. Banner «Nuova versione disponibile» e `navigator.storage.persist()`.

## In pausa
- Artefatto Claude con la prima versione (non aggiornato).
