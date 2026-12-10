---
description: Salva lo stato della sessione nei documenti del progetto e pubblica su GitHub (e quindi l'app)
model: sonnet
---

Chiudiamo la sessione. Senza rileggere file che non servono:

1. Aggiorna `docs/STATO.md`: data di oggi, versione dell'app (`APP_VERSION` in `js/version.js`), fase attuale, cosa è stato fatto in questa sessione, cosa è in corso, prossimi passi, cosa è in pausa. **Riscrivi** il file tenendolo sotto le 60 righe: è una fotografia dello stato, non un diario.
2. Aggiungi a `docs/DECISIONI.md` le decisioni prese oggi (una riga nella tabella: data, decisione, motivazione). Non riscrivere quelle vecchie. Aggiorna `docs/DOMANDE-APERTE.md`: togli le domande risolte, aggiungi le nuove.
3. Se è cambiato codice dell'app:
   - verifica che `APP_VERSION` in `js/version.js` sia stata aumentata rispetto all'ultimo commit (`git diff HEAD -- js/version.js`); se no, aumentala di uno, altrimenti l'app installata non si aggiorna;
   - se un file nuovo deve funzionare offline, controlla che sia nell'elenco `SHELL` di `sw.js`;
   - controlla la sintassi con `node --check` sui file `js/` modificati e, se ci sono script di prova, eseguili e riporta l'esito;
   - allinea la sezione Architettura di `CLAUDE.md`.
4. Affida all'agente `git-readme`, in primo piano (non in background), con una sintesi delle novità di oggi:
   - aggiornare `CHANGELOG.md` e, se servono, le sezioni di `README.md` toccate dalle novità;
   - **il repository `PZero/Inchiostro` è PUBBLICO**: controllo privacy prima del push (chiavi, token, password, `.env`, file `.note` con appunti dell'utente, registrazioni audio, email, percorsi locali con il nome utente Windows, dati personali); se trova qualcosa, si ferma e riporta;
   - `git add -A`, commit e push su `origin main`;
   - verificare con `git status` che sia tutto pulito, con `git ls-remote origin` che `main` remoto punti al commit locale e che il workflow Pages sia andato a buon fine (`gh run list`), perché il push ripubblica l'app.
   Da sessione cloud: branch `cloud/<data>-<argomento>` + Pull Request.
5. Rispondimi con 5 righe al massimo: cosa è stato salvato (commit, versione pubblicata) e da dove ripartire la prossima volta. Ricorda che per vedere la nuova versione l'app installata va chiusa e riaperta.
6. Come ultima riga scrivi: «Ora puoi digitare `/clear` (poi `/stato` per ripartire).» Un comando non può svuotare la chat da solo: `/clear` va digitato dall'utente.
