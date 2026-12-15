# Changelog – Inchiostro

## 15/12/2026
- repo: pronto per APPerò: `appero.json`, workflow `appero.yml`, descrizioni IT/EN e screenshot in `store/`, pagina `privacy.html`, screenshot nel manifest (v31)

## 12/12/2026
- app: il pannello delle note vocali mostra la durata totale del foglio, il numero di note e lo spazio occupato (v30)

## 11/12/2026
- app: «Copia tutto» nel pannello delle note vocali: tutte le trascrizioni del foglio negli appunti in un solo testo, dalla più vecchia alla più recente, ognuna con data e ora (v29)
- app: le note vocali si trascrivono da sole in sottofondo, una alla volta dalla più vecchia, con Whisper su un solo core: la registrazione in corso non perde nulla e il PC resta libero; testo sotto ogni nota con «Copia testo»; disattivabile nelle impostazioni (v28)
- app: nuova icona (pennino nero e oro su carta crema); barra degli strumenti un po' più lunga (470 px, 610 px se orizzontale) perché il pulsante delle note vocali restava nascosto (v28)
- repo: README riscritto con tutte le funzionalità
- app: pulsante «Note vocali» nella barra: registri pensieri legati al foglio, li vedi in elenco con data, ora e durata, li riascolti, scarichi (.webm) o elimini; salvate nel database dell'app sul disco, anche durante la registrazione (v27)
- app: dettatura offline su 2 core invece di 4 (con 4 il disegno si bloccava); mentre si scrive con la penna la frase successiva aspetta; nelle impostazioni si sceglie 1, 2 o 4 core (v27)
- app: corretto: dopo aver modificato il testo dettato, una nuova dettatura apriva un secondo riquadro; ora la modifica aperta si salva e il testo resta nello stesso riquadro (v27)
- app: dettatura offline circa due volte più veloce: Whisper usa 4 core del processore invece di uno (13 s di parlato trascritti in 10 s invece di 19 s); vale dalla seconda apertura dopo l'aggiornamento (v26)
- app: sul riquadro della dettatura due pulsanti: matita per correggere il testo (le righe vanno a capo da sole) e copia di tutto il testo negli appunti; il riquadro resta visibile finita la dettatura, finché non si torna a scrivere, e ricompare selezionando il testo dettato (v26)

## 10/12/2026
- app: maniglie anche in alto e in basso sul testo: si sceglie l'altezza e le righe si allargano o si stringono per starci, caratteri invariati (v25)
- app: maniglie ai lati di un testo selezionato per cambiare la larghezza delle righe senza cambiare la grandezza dei caratteri; ingrandendo dagli angoli anche la larghezza delle righe cresce (prima il testo dettato diventava una colonna stretta) (v24)
- app: il microfono della barra è un interruttore (un tocco avvia, un altro ferma) e mentre si detta non compare il pannello, solo il riquadro nella nota; tenuto premuto apre il pannello; se il riquadro è fuori schermo torna in vista all'avvio (v23)
- app: il pannello della dettatura non ripete più il testo (si vede solo nel riquadro della nota) ed è più piccolo; se il riquadro è fuori dallo schermo, «Porta qui il riquadro» lo riporta nella vista (v22)
- app: dettatura tenendo premuto con la penna il microfono (nella barra o nel pannello), come Ctrl+Shift: utile con il PC girato a tavoletta, senza tastiera; il tocco breve apre e chiude il pannello come prima (v21)
- app: lo zoom minimo permette sempre di vedere tutta la nota; dopo aver scritto molto ingranditi ci si fermava allo 0,5% della nuova scala adattiva (v20)
- app: con il pannello della dettatura aperto, il testo incollato (come fanno i programmi di dettatura esterni, es. Wispr Flow) va nel riquadro della dettatura invece che in un testo nuovo (v19)
- app: dettatura senza scatti: in automatico, se il modello grande sulla scheda grafica è più lento del parlato (grafica integrata: 27 s per 10 s, disegno a 4 fotogrammi al secondo) si passa per sempre a Whisper small sul processore; nuova scelta «Small sul processore» nelle impostazioni (v18)
- app: un solo riquadro di dettatura per nota, salvato con la nota: tutto il dettato si aggiunge lì anche dopo aver chiuso il pannello o riaperto l'app; tolto «Nuovo blocco» (v17)
- app: dettatura con Ctrl+Shift tenuti premuti; il testo va in un riquadro che nasce dove si trova la penna, si trascina dove si vuole e resta lo stesso oggetto per tutta la dettatura (v16)
- app: barra degli strumenti corta (al massimo 420 px, 560 px se orizzontale) con sfumature dove ci sono strumenti nascosti; lancio più tollerante (v15)
- app: barra degli strumenti più compatta; si trascina e si lancia con penna, dito o mouse, con inerzia e un «tac» per ogni strumento che scorre (disattivabile nelle impostazioni) (v14)
- app: versione in uso mostrata in fondo alla barra; il service worker scarica i file saltando la cache del browser (prima una versione nuova poteva restare con i file della precedente), versione in `js/version.js` (v13)
- app: zoom massimo mai sotto 100× la scala base, per rileggere appunti scritti a una scala adattiva più fine (v12)
- app: note grandi con zoom adattivo: apertura e ridisegno da 57 s a 0,3 s (indice spaziale a più livelli, v11)
- app: dettatura vocale (pulsante microfono, Ctrl+Spazio) con Whisper offline o riconoscimento online; il testo diventa un oggetto della nota (v10)
- app: anteprime della libreria anche per note importate o mai modificate
- app: pan e zoom via trasformazione CSS, livelli vuoti nascosti, pagine PDF con mipmap e versioni scure precalcolate (v9)
- app: palm rejection che non blocca più le dita dopo la penna
- repo: comandi di fine sessione, documenti di stato e decisioni

## 09/12/2026
- app: cache a tessere dell'inchiostro, tratto in corso incrementale (v7–v8)
- app: zoom adattivo, secchiello, spessori rapidi, scrittura a mano → testo offline
- app: prima versione pubblicata su GitHub Pages
