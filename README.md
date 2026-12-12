<p align="center">
  <img src="icons/icon-192.png" width="112" alt="Icona di Inchiostro">
</p>

<h1 align="center">Inchiostro</h1>

<p align="center">
  <b>Appunti a mano libera su PC Windows, con penna e touch.</b><br>
  Un foglio infinito, pagine-cornice, esportazione PDF e tutto salvato sul tuo PC.<br>
  Nessun account, nessun server: funziona anche offline.
</p>

<p align="center">
  <a href="https://pzero.github.io/Inchiostro/"><b>Apri l'app</b></a>
  &nbsp;·&nbsp; versione <code>inchiostro-v27</code>
  &nbsp;·&nbsp; <a href="CHANGELOG.md">Novità</a>
</p>

---

## Indice

- [Come si installa](#come-si-installa)
- [Il foglio e gli strumenti](#il-foglio-e-gli-strumenti)
- [Zoom adattivo e navigazione](#zoom-adattivo-e-navigazione)
- [Selezione, testo e maniglie](#selezione-testo-e-maniglie)
- [Pagine-cornice ed esportazione PDF](#pagine-cornice-ed-esportazione-pdf)
- [Libreria dei fogli](#libreria-dei-fogli)
- [Scrittura a mano → testo](#scrittura-a-mano--testo)
- [Dettatura vocale](#dettatura-vocale)
- [Note vocali](#note-vocali)
- [Import, export e backup](#import-export-e-backup)
- [Impostazioni](#impostazioni)
- [Scorciatoie da tastiera](#scorciatoie-da-tastiera)
- [Penna, dita e mouse](#penna-dita-e-mouse)
- [Dove stanno i dati](#dove-stanno-i-dati)
- [Limiti noti](#limiti-noti)
- [Per chi sviluppa](#per-chi-sviluppa)

---

## Come si installa

1. Apri **[pzero.github.io/Inchiostro](https://pzero.github.io/Inchiostro/)** con **Chrome** o **Edge** su Windows.
2. Premi il pulsante **Installa come app** nella barra in alto (oppure menu del browser › *App* › *Installa*).
3. L'app compare nel menu Start e nella barra delle applicazioni, con la barra del titolo integrata.

Dopo la prima apertura l'app funziona **offline**: i file vengono messi in cache dal service worker.
Con un doppio clic su un file `.note` in Esplora file si apre direttamente il foglio.

> Gli aggiornamenti arrivano da soli: alla riapertura l'app scarica la versione nuova.

---

## Il foglio e gli strumenti

Il foglio è infinito: scrivi dove vuoi, zoomi e ti sposti. La barra degli strumenti è sul bordo
(sinistra di default, spostabile in alto, in basso o a destra) e si trascina o si lancia con penna, dito o mouse,
con un po' di inerzia.

| Strumento | Cosa fa |
|---|---|
| **1 Penna** | Tratto con pressione: curva *morbida / lineare / rigida*, spessore minimo e stabilizzatore per la scrittura veloce |
| **2 Pennarello calligrafico** | Tratto calligrafico, più spesso della penna |
| **3 Evidenziatore** | Colore sotto l'inchiostro, senza coprire il testo. Opzione *linee perfettamente dritte* |
| **4 Gomma** | Modalità *Tratto intero* (cancella tutto il tratto) o *Precisione* (cancella solo la parte toccata) |
| **5 Lazo** | Seleziona: traccia un'area, oppure tocca un elemento. Vedi [Selezione](#selezione-testo-e-maniglie) |
| **6 Testo** | Scrivi testo digitato, con a capo automatico e maniglie per la forma |
| **7 Cornice / Pagina** | Crea una pagina (formati A4 verticale e orizzontale, slide 16:9, quadrato) |
| **8 Secchiello** | Riempie un'area chiusa con il colore scelto |
| **Immagine** (barra) | Inserisce immagini (PNG, JPG, WebP, GIF) o PDF |
| **Microfono** (barra) | Dettatura vocale: vedi [Dettatura](#dettatura-vocale) |
| **Note vocali** (barra) | Registra e riascolta i tuoi pensieri: vedi [Note vocali](#note-vocali) |

**Preferiti.** Cinque pulsanti colorati nella barra: un tocco passa allo strumento salvato con il suo colore;
tenuto premuto salva lo strumento e il colore attuali. Lo spessore resta quello che hai scelto.

**Forme intelligenti.** Quando finisci un tratto e tieni ferma la penna per un attimo, Inchiostro riconosce
**linea, freccia, rettangolo, cerchio, ellisse o triangolo** e la raddrizza. Si può spegnere, e si regola l'attesa.

**Linea dritta.** Tenendo premuto **Shift** mentre disegni, il tratto diventa una linea retta.

**Spessore e colore.** Ogni strumento ha il suo spessore (tasti `[` e `]` per aumentarlo o diminuirlo)
e una tavolozza di colori; con il pulsante laterale della penna scegli se fa da gomma o da lazo.

**Carta e pattern.** Dal pulsante *Foglio* scegli la carta (*Automatica* segue il tema di Windows, *Bianca*,
*Avorio*, *Scura*) e il pattern (*Vuoto*, *Puntini*, *Quadretti*, *Righe*). Sulla carta scura l'inchiostro nero
diventa chiaro, da solo.

**Annulla e ripeti.** Con i pulsanti della barra o con `Ctrl+Z` / `Ctrl+Y`. Con le dita: tocco a due dita = annulla,
tocco a tre dita = ripeti.

**Salvataggio automatico.** Ogni tratto viene salvato subito sul PC: non serve premere "salva".
Il puntino accanto al titolo dice se è tutto a posto.

---

## Zoom adattivo e navigazione

- **Sposta**: barra spaziatrice + trascina, due dita sullo schermo, oppure rotellina (se impostata su *Scorri*).
- **Zoom**: rotellina del mouse, pizzico a due dita, `Ctrl+ +` e `Ctrl+ −`, oppure i pulsanti in basso a destra.
- **Adatta**: `Ctrl+1` porta a vedere tutto il contenuto (o la selezione); `Ctrl+0` torna al 100%.
- **Minimappa**: piccola mappa del foglio, un tocco per spostarti. Si mostra o si nasconde dal pulsante o dalle impostazioni.

**Zoom adattivo.** Se inizi a scrivere molto lontano dal 100% (sotto il 50% o sopra il 200%), quel livello diventa
il nuovo 100%: spessori, testo e pagine restano di grandezza naturale. Lo zoom minimo permette sempre di vedere
tutta la nota, anche dopo molto lavoro. Lo zoom massimo non scende mai sotto 100 volte la scala base,
così puoi rileggere anche i dettagli più fini.

**Foglio grande.** Il disegno è diviso in tessere e si aggiorna solo dove cambia qualcosa, quindi anche i fogli
molto pieni restano fluidi.

---

## Selezione, testo e maniglie

Con il **lazo** selezioni con un'area o toccando un singolo elemento. Sulla selezione puoi:

- **spostare**, **ruotare** (maniglia in alto) e **ridimensionare** (dagli angoli);
- **copiare, tagliare, incollare, duplicare** (`Ctrl+C`, `Ctrl+X`, `Ctrl+V`, `Ctrl+D`);
- **portare avanti o indietro** nell'ordine di sovrapposizione, **bloccare** (utile per un'immagine di sfondo);
- **cambiare colore**;
- **creare una pagina** dalla selezione (tasto `G`);
- **convertire la scrittura a mano in testo** («In testo», vedi sotto).

**Testo.** Con lo strumento *Testo* tocchi il foglio e scrivi; `Esc` o `Ctrl+Invio` conferma.
Il testo ha maniglie:

- ai **lati**: cambiano la larghezza delle righe, senza cambiare la grandezza dei caratteri;
- in **alto e in basso**: cambiano l'altezza, e le righe si allargano o si stringono per starci;
- agli **angoli**: ingrandiscono o rimpiccioliscono il testo, con le righe che seguono.

Incollando testo da un altro programma, il testo diventa un oggetto del foglio.

---

## Pagine-cornice ed esportazione PDF

Una **pagina** è una cornice sul foglio infinito. Serve per organizzare gli appunti in pagine vere
e per esportarle una per una.

- Crea una cornice con lo strumento *Cornice / Pagina* (formato scelto dai preset) oppure dalla selezione (`G`).
- Ogni pagina ha titolo, colore, può essere **bloccata** (non si modifica per sbaglio), duplicata, esportata da sola
  o eliminata (solo la cornice, oppure cornice e contenuto).
- Il pulsante **Pagine** elenca tutte le pagine del foglio e ti porta a quella scelta.

**Esportazione PDF** (`Ctrl+E`): puoi esportare
- tutte le pagine in ordine,
- l'intero foglio in una sola pagina,
- oppure una singola pagina.

Il PDF è composto da immagini ad alta risoluzione (circa 200 dpi). Opzioni: includere il pattern dello sfondo,
e una **versione chiara per la stampa** quando il foglio usa la carta scura.

---

## Libreria dei fogli

Premi `Ctrl+O` o il pulsante di casa in alto a sinistra.

- Ogni foglio ha un'**anteprima**, la data e il numero di pagine.
- **Quaderni**: raggruppa i fogli per materia o progetto; filtri *Tutti*, i singoli quaderni e *Senza quaderno*.
- **Tag**: etichette libere per foglio.
- **Ricerca** per titolo, pagina, quaderno o tag.
- Per ogni foglio: **rinomina, sposta in un quaderno, tag, duplica, esporta backup, elimina**.
- **Nuovo foglio** e **Importa** (un file `.note` o `.json`).

---

## Scrittura a mano → testo

Scrivi a mano con la penna, poi trasformala in testo modificabile:

1. Con il **lazo** seleziona la scrittura (non l'evidenziatore).
2. Premi **«In testo»** nella barra di selezione.
3. Il riconoscimento avviene **sul tuo PC**. Puoi correggere il testo prima di confermare, poi
   *Aggiungi sotto* oppure *Sostituisci i tratti*.

Il modello (TrOCR, quantizzato) è incluso nell'app o si scarica una volta sola dal sito alla prima conversione.
Puoi scaricarlo in anticipo da **Impostazioni › Scrittura a mano in testo › Scarica ora**. Poi funziona offline.

> Il modello è addestrato soprattutto su scrittura in inglese: con accenti, corsivo molto legato o lettere
> ambigue (l/I) può sbagliare. Per questo il testo resta modificabile prima di essere inserito.

---

## Dettatura vocale

Detta invece di scrivere. Il testo va in un **riquadro unico per ogni nota**, salvato con la nota stessa.

**Come si avvia**
- **Ctrl+Shift** tenuti premuti: parli mentre li tieni, rilasci e la frase viene trascritta.
  Utile con il PC girato a tavoletta, senza tastiera.
- **Microfono della barra**: un tocco avvia, un altro ferma. Non compare alcun pannello.
- **Microfono tenuto premuto** (circa 0,6 s): apre il pannello con motore e stato. Se il riquadro è fuori schermo, il pulsante *Porta qui il riquadro* lo riporta in vista.

**Il riquadro.** Nasce dove si trova la penna, si trascina dove vuoi ed è lo stesso oggetto per tutta la dettatura:
ogni frase si aggiunge lì, anche dopo aver chiuso il pannello o riaperto l'app.
Due pulsanti: **matita** per correggere il testo (con a capo automatico) e **copia** per portare tutto il testo negli appunti.
Resta visibile a fine dettatura finché non torni a scrivere.

**Testo incollato.** Con il pannello aperto (o durante la dettatura), il testo incollato da un altro programma
di dettatura va nel riquadro invece di creare un testo nuovo.

**Motori**

| Motore | Dove gira | Note |
|---|---|---|
| **Automatico** (predefinito) | Sul PC | Prova il modello grande; se è troppo lento sul tuo PC passa al modello piccolo |
| **Whisper (offline)** | Sul PC, nel browser | Mette punteggiatura. Funziona anche senza rete, dopo il primo download |
| **Chrome/Edge (online)** | Servizio vocale del browser | Mostra il testo mentre parli. Richiede la rete e l'audio passa dal servizio di Chrome o Edge |

**Modelli Whisper** (dimensioni indicative, come le mostra l'app)

| Modello | Dimensione | Quando conviene |
|---|---|---|
| Large v3 Turbo (scheda grafica) | circa 560 MB | Qualità massima, ma solo con una scheda grafica veloce; altrimenti il disegno va a scatti |
| Small sul processore | circa 250 MB | Un po' più lento, ma il disegno resta fluido |
| Small (scheda grafica) | circa 250 MB | Se la scheda grafica è buona e vuoi il modello piccolo |

Il modello si scarica da Hugging Face alla prima dettatura e resta nella cache del browser.
**Core del processore**: 1, 2 o 4. Più core trascrivono più in fretta ma tolgono forza al disegno; il predefinito è 2.
Il multi-core funziona dalla seconda apertura dell'app, quando il service worker è attivo.

---

## Note vocali

Registra i tuoi pensieri legati al foglio aperto, senza fermare il lavoro.

- Pulsante **Note vocali** nella barra: si apre l'elenco delle registrazioni del foglio, ognuna con **data, ora e durata**.
- **Registra** / ferma. La registrazione continua anche se chiudi il pannello: il pulsante resta rosso.
- Ogni nota si può **ascoltare** direttamente, **scaricare** come file `.webm` (per trascriverla con altri programmi) o **eliminare**.
- Le note vengono salvate ogni 60 secondi mentre registri, così una chiusura improvvisa non fa perdere tutto.
- Formato WebM/Opus: circa 14 MB per ora di registrazione.
- **Trascrizione automatica in sottofondo**: ogni nota finita viene trasformata in testo da Whisper, offline, una alla volta dalla più vecchia, usando **un solo core** del processore. La registrazione in corso non ne risente e il PC resta libero. Il testo compare sotto la nota, con **Copia testo**. Si disattiva in Impostazioni → Dettatura.
- In cima all'elenco, la **durata totale** delle note del foglio, quante sono e quanto spazio occupano.
- **Copia tutto**: mette negli appunti tutte le trascrizioni del foglio in un solo testo, dalla più vecchia alla più recente, ognuna preceduta da data e ora.

> Le note vocali sono nel database dell'app sul tuo PC. Il backup `.note` e l'esportazione di tutti i fogli
> **non le includono ancora**: per conservarle scaricale una a una.

---

## Import, export e backup

**Import**
- **Immagini** (PNG, JPG, WebP, GIF): trascinale nella finestra, incollale (`Ctrl+V`) o scegli *Immagine* dalla barra.
- **PDF**: ogni pagina diventa una pagina del foglio (fino a 200 pagine).
- **File `.note` e `.json`**: si riaprono come fogli nuovi dalla libreria o con doppio clic.

**Export** (`Ctrl+E`)

| Formato | Cosa ottieni |
|---|---|
| **PDF** | Pagine, intero foglio o una pagina sola (composto da immagini, circa 200 dpi) |
| **PNG** | Immagine a 1×, 2× (nitida, predefinita) o 3× (stampa) |
| **SVG** | Immagine vettoriale, da modificare in altri programmi |
| **Backup .note** | Il foglio in un file riapribile su un altro PC |
| **Backup di tutti i fogli (.json)** | Un unico file con tutti i fogli, da reimportare |

**Salva come file** (`Ctrl+S`): salva il foglio in un file `.note` che scegli tu (ad esempio in una cartella
sincronizzata). Nelle volte successive sovrascrive lo stesso file.

---

## Impostazioni

Il pulsante ingranaggio in alto apre le impostazioni, raggruppate così:

| Gruppo | Cosa si regola |
|---|---|
| **Penna** | Curva di pressione, spessore minimo, stabilizzatore, pulsante laterale (gomma o lazo), riconoscimento forme e attesa |
| **Dita e palm rejection** | Un dito sposta il foglio o è ignorato, ritardo dopo la penna (le dita restano ignorate), tocchi a 2 e 3 dita, *Disegna con il dito* |
| **Mouse e interfaccia** | Zoom adattivo, rotellina (zoom o scorrimento), posizione della barra, minimappa, suono «tac» della barra |
| **Scrittura a mano in testo** | Scarica o verifica il modello offline |
| **Dettatura** | Motore, modello Whisper, core del processore, scarica o verifica il modello vocale |
| **Scorciatoie** | Il riepilogo di tutti i tasti |

*Disegna con il dito* serve per schermi senza penna: un dito scrive, due dita navigano.
**Ripristina predefiniti** riporta tutto come era.

Il pulsante **Riduci la barra** (in fondo alla barra) la comprime per lavorare in modalità concentrata.

---

## Scorciatoie da tastiera

| Tasto | Azione |
|---|---|
| `Ctrl+Z` · `Ctrl+Y` (o `Ctrl+Shift+Z`) | Annulla · Ripeti |
| `Ctrl+S` | Salva il foglio come file `.note` |
| `Ctrl+E` | Esporta |
| `Ctrl+O` | Libreria dei fogli |
| `Ctrl+C` · `Ctrl+X` · `Ctrl+V` | Copia · Taglia · Incolla |
| `Ctrl+D` | Duplica la selezione |
| `Ctrl+A` | Seleziona tutto |
| `Ctrl+0` · `Ctrl+1` | Zoom 100% · Adatta al contenuto o alla selezione |
| `Ctrl+ +` · `Ctrl+ −` | Ingrandisci · Riduci |
| `1` … `8` | Penna · Pennarello · Evidenziatore · Gomma · Lazo · Testo · Cornice · Secchiello |
| `P` `M` `H` `E` `L` `T` `F` `B` | Stessi strumenti, con le lettere |
| `[` · `]` | Spessore − · + |
| `G` | Crea una pagina dalla selezione |
| `Canc` / `Backspace` | Elimina la selezione (o la cornice selezionata) |
| `Esc` | Deseleziona e chiude i menu |
| `Spazio` + trascina | Sposta il foglio |
| `Shift` mentre disegni | Linea dritta |
| `Ctrl+Shift` (tenuti) | Dettatura vocale |

---

## Penna, dita e mouse

| Input | Gesto |
|---|---|
| **Penna attiva** | Scrive. Il pulsante laterale fa da gomma o da lazo (impostazione). Tenere ferma la penna a fine tratto riconosce le forme |
| **Dito** | Sposta il foglio. Con *Disegna con il dito* attivo, scrive; due dita navigano |
| **Due dita** | Sposta il foglio e zoom a pizzico |
| **Tocco a due dita** | Annulla (se attivo) |
| **Tocco a tre dita** | Ripeti (se attivo) |
| **Mouse, rotellina** | Zoom (oppure scorrimento, da impostazioni). `Ctrl` + rotellina è sempre zoom |
| **Mouse, `Shift` + rotellina** | Scorre in orizzontale |

**Palm rejection**: quando scrivi con la penna, il palmo appoggiato non lascia segni. Le dita restano ignorate
per un breve ritardo dopo l'ultimo tratto, ritardo che puoi regolare.

---

## Dove stanno i dati

- **Sul tuo PC, nel browser.** Ogni tratto viene salvato in IndexedDB, nel profilo del browser, per sito.
  Non c'è un server e non c'è un account.
- **Backup**: esporta regolarmente un backup `.note` o `.json`. Se cancelli i dati del sito dal browser,
  i fogli spariscono.
- **File `.note`**: il formato del foglio. Puoi tenerlo in una cartella sincronizzata (ad esempio OneDrive) e riaprirlo su un altro PC.
- **Modelli**: il riconoscimento della scrittura (TrOCR) è incluso nell'app, nella cartella `models/`.
  Il modello di dettatura Whisper si scarica da Hugging Face alla prima dettatura e resta nella cache del browser.

**Privacy.** Inchiostro non invia i tuoi appunti a nessuno. Le uniche richieste di rete sono il caricamento
dell'app dal sito e il download dei modelli (la scrittura a mano e Whisper girano sul PC).
L'unica eccezione è il riconoscimento *Chrome/Edge (online)*, che usa il servizio vocale del browser.

---

## Limiti noti

- **Solo Windows con Chrome o Edge** è stato usato e pensato. Altri browser e l'iPad non sono stati provati.
- **Il PDF è raster** (immagini a circa 200 dpi), non vettoriale. Per un'immagine vettoriale usa l'SVG.
- **Le note vocali non entrano nel backup `.note` né in quello di tutti i fogli**: vanno scaricate a parte.
- **Scrittura a mano**: il modello è addestrato soprattutto sull'inglese; con accenti e corsivo stretto può sbagliare.
- **Dettatura**: con Whisper su processore o su scheda grafica debole il disegno può rallentare; scegli il modello e i core in base al PC.
  Il multi-core parte dalla seconda apertura dell'app.
- **Salvataggio su file** (`Ctrl+S`) con scelta del file richiede Chrome o Edge; altrove il file viene scaricato.
- **Sincronizzazione tra dispositivi**: non c'è. Il foglio resta sul PC dove lo scrivi; per spostarlo usa il file `.note`.

---

## Per chi sviluppa

L'app è fatta di file statici: niente server e niente build. Si modifica un file e si ricarica la pagina.

### Struttura

| File | Cosa contiene |
|---|---|
| `index.html` | Markup dell'app, icone SVG |
| `css/app.css` | Stile |
| `js/geom.js` | Geometria: Catmull-Rom, hit-test, forme, trasformazioni, riconoscimento delle forme |
| `js/store.js` | IndexedDB (fogli, elementi, impostazioni) con ripiego in memoria |
| `js/render.js` | Rendering su canvas: carta, pattern, pagine, tratti, evidenziatore, testo, immagini |
| `js/app.js` | Core: input di penna, dita e mouse, palm rejection, strumenti, annulla/ripeti, salvataggio |
| `js/ui.js` | Interfaccia: barra, preferiti, pagine, libreria, import/export, impostazioni, PWA, scrittura a mano |
| `js/dictate.js` | Dettatura: Ctrl+Shift, microfono della barra, riquadro della nota |
| `js/stt-worker.js` | Whisper nel browser, in un Web Worker |
| `js/voice.js` | Note vocali: registrazione, elenco, ascolto, download, eliminazione |
| `js/htr-worker.js` | Riconoscimento della scrittura a mano (TrOCR), in un Web Worker |
| `js/version.js` | Versione dell'app (`APP_VERSION`) |
| `sw.js` | Service worker, offline |
| `manifest.webmanifest` | Installazione, scorciatoie, apertura dei file `.note` |
| `vendor/` | Librerie locali: jsPDF, pdf.js, transformers.js con ONNX Runtime WASM |
| `models/` | Modello TrOCR per la scrittura a mano |
| `icons/` | Icone 192 e 512, e versione maskable |
| `docs/` | Stato del progetto, decisioni, domande aperte |
| `CHANGELOG.md` | Novità per data |
| `CLAUDE.md` | Contesto del progetto per chi lavora con gli assistenti di codice |

### Avvio locale

```bash
python -m http.server 8790
```

Poi apri `http://localhost:8790`. (`localhost` è un contesto sicuro, quindi il service worker funziona anche in locale.)
Il service worker mette in cache i file: se non vedi una modifica, ricarica la pagina forzando l'aggiornamento.

### Versione

A ogni rilascio incrementa `APP_VERSION` in `js/version.js` (per esempio `inchiostro-v28`). Il service worker la usa
come nome della cache, e l'app la mostra in fondo alla barra. Senza il cambio di versione, l'app installata non si aggiorna.

### Pubblicazione

Ogni push su `main` pubblica l'app su GitHub Pages, tramite il workflow `.github/workflows/pages.yml`
(Settings › Pages › Source: **GitHub Actions**).

---

<p align="center">
  Fatto per scrivere a mano, senza distrazioni.
</p>
