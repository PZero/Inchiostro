# Decisioni – Inchiostro

| Data | Decisione | Motivazione |
|---|---|---|
| 09/12/2026 | PWA statica su GitHub Pages (artefatto + pacchetto) | Installabile da Chrome/Edge su Windows, offline, nessun server |
| 09/12/2026 | Riconoscimento della scrittura offline con TrOCR small quantizzato servito dall'app | Privacy e funzionamento senza rete |
| 09/12/2026 | Zoom adattivo: il livello a cui si scrive diventa il nuovo 100% | L'utente scriveva al 2% con tratti e pagine innaturali |
| 09/12/2026 | Cache a tessere dell'inchiostro | Ogni ridisegno ripassava tutti i tratti visibili |
| 10/12/2026 | Pan e zoom via trasformazione CSS, ridisegno a gesto fermo | Su schermi 2,5x ridipingere 3 canvas a ogni frame costava secondi |
| 10/12/2026 | Palm rejection: hover della penna valido solo 450 ms dopo l'ultimo evento | Windows non sempre segnala la penna che si allontana: le dita restavano bloccate 2,5 s |
| 10/12/2026 | Dettatura con Whisper nel browser (turbo con WebGPU, small su CPU) + Web Speech online come ripiego | Qualità vicina a Wispr, offline dopo il primo download |
| 10/12/2026 | Push-to-talk con Ctrl+Spazio tenuto premuto | Spazio da solo è già il pan; Ctrl+Spazio non è usato da Chrome su Windows |
| 10/12/2026 | Progetto rinominato Inchiostro anche nella cartella locale | Richiesta dell'utente |
| 10/12/2026 | Indice spaziale a più livelli (celle 512·8^l, ogni elemento nel livello adatto alla sua grandezza) | Con lo zoom adattivo i tratti coprivano migliaia di celle: 57 s per aprire la nota reale |
| 10/12/2026 | Zoom massimo = 100 / min(unità, 1) invece di 100 / unità | Con lo zoom adattivo gli appunti scritti a scala più fine diventavano illeggibili |
| 10/12/2026 | Versione unica in `js/version.js`, letta da service worker e pagina; installazione con `cache: 'reload'` | L'etichetta mostra il codice che gira davvero; la cache HTTP aveva messo file vecchi in una cache nuova |
| 10/12/2026 | Scorrimento della barra gestito in JS (touch-action: none, soglia 8 px, attrito 0,9965/ms) | La penna non fa scorrere nativamente; serve lo stesso gesto per penna, dito e mouse, con inerzia e suono |
| 10/12/2026 | Dettatura con Ctrl+Shift tenuti invece di Ctrl+Spazio; riquadro unico trascinabile nato dove si trova la penna | Richiesta dell'utente: decidere dove va il testo e continuare a dettare nello stesso oggetto |
| 10/12/2026 | A pannello della dettatura aperto, l'incolla di testo va nel riquadro della dettatura (`A.pasteText`) | Wispr Flow e simili scrivono incollando: senza questo ogni frase diventava un testo nuovo; a pannello chiuso l'incolla resta normale |
| 10/12/2026 | Whisper in automatico: turbo su GPU, ma se trascrive più lento di 1,5× il parlato si passa per sempre a small sul processore (`dictAuto` nel kv) | Misure sul PC dell'utente: turbo su GPU integrata occupa la grafica e il disegno va a 4 fps; small su CPU è corretto e non tocca il disegno; small su GPU senza f16 sbaglia il testo |
| 10/12/2026 | Un solo riquadro di dettatura per nota, riferito da `dictId` nel record della nota | L'utente vuole che ogni Ctrl+Shift aggiunga testo sempre nello stesso riquadro, anche dopo chiusure e riaperture |
| 10/12/2026 | Zoom minimo = il più piccolo tra 0,5% della scala adattiva e ¼ della vista che contiene tutta la nota | Scrivendo molto ingranditi la scala adattiva scendeva e non si poteva più rimpicciolire per vedere l'insieme |
| 10/12/2026 | Push-to-talk anche con la penna: pressione di 250 ms sul microfono (barra o pannello), rilascio = stop; tocco breve invariato | Con il PC girato a tavoletta l'utente non vede la tastiera e Ctrl+Shift è scomodo |
| 10/12/2026 | Pannello della dettatura senza testo (solo stato e frase provvisoria su una riga); pulsante «Porta qui il riquadro» quando è fuori schermo | Testo doppio e schermo occupato; il pannello mostrava anche testo di un riquadro già cancellato |
| 10/12/2026 | Microfono della barra come interruttore (tocco = avvia/ferma), pannello solo con pressione lunga (600 ms); dettatura senza pannello, con il riquadro visibile; tolto il push-to-talk con la penna della v21 | Preferenza dell'utente: il pannello sopra la nota mentre parla dà fastidio |
| 10/12/2026 | Maniglie laterali sul testo (solo selezione singola, non ruotato né bloccato) che ridistribuiscono le righe (`maxW`, `raw`); `G.xform` scala anche `maxW` | Gli angoli scalavano i caratteri ma non `maxW`: il dettato successivo andava a capo stretto e il testo diventava una colonna |
| 10/12/2026 | Maniglie alta e bassa del testo: l'altezza scelta diventa un numero di righe e si cerca (bisezione) la larghezza più stretta che ci sta | Nel testo l'altezza dipende dalle righe: è l'unico modo di «tirarlo in altezza» senza deformare i caratteri |
| 10/12/2026 | Misure di prestazioni sul PC dell'utente con una copia dei dati reali dell'app installata | Il banco di prova in cloud non aveva la scala adattiva e non mostrava il problema |
| 11/12/2026 | Pagina isolata (COOP same-origin, COEP credentialless) con intestazioni aggiunte dal service worker; Whisper WASM con min(4, core−2) thread | Misura sul PC dell'utente, whisper-small su CPU, 13,3 s di parlato: 19 s con 1 thread, 10 s con 4, 10 s con 6. GitHub Pages non permette intestazioni; credentialless lascia scaricare il modello da Hugging Face |
| 11/12/2026 | Modifica del testo dettato sul testo continuo (`raw`) con a capo automatico alla larghezza `maxW`; copia negli appunti con ripiego `execCommand` | Modificare le righe già spezzate lasciava a capo fissi; nel browser integrato `clipboard.writeText` è negato |
| 11/12/2026 | Whisper su 2 core di base (impostazione 1/2/4, passata al worker con `?t=`); le frasi aspettano che la penna sia ferma da 0,5 s | Ryzen 7 4700U: 13,3 s di parlato in 17 s (1 core), 11,5 s (2), 8 s (4); con 4 l'utente vedeva il disegno bloccato fino a un minuto con le frasi in coda |
| 11/12/2026 | Note vocali in WebM/Opus 32 kbit/s nel negozio kv (chiave `audio|foglio|id`), senza cambiare lo schema del database; salvataggio ogni 60 s e alla fine | L'utente ha preferito il database dell'app a una cartella in Documenti: sta sul disco, si legge solo ciò che serve; nessuna migrazione di schema che potrebbe bloccarsi con l'app aperta in un'altra finestra |
