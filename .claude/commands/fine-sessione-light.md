---
description: Chiusura veloce, solo documenti locali (niente CHANGELOG, README, commit né push)
model: sonnet
---

Chiusura veloce della sessione. Niente sottoagenti, niente test. Senza rileggere file che non servono:

1. Aggiorna `docs/STATO.md`: data di oggi, versione dell'app (`APP_VERSION` in `js/version.js`), fase attuale, cosa è stato fatto in questa sessione, cosa è in corso, prossimi passi, cosa è in pausa. **Riscrivi** il file tenendolo sotto le 60 righe: è una fotografia dello stato, non un diario. In fondo annota: «Ultima chiusura veloce: <data>, modifiche non pubblicate (CHANGELOG, README e commit al prossimo `/fine-sessione`).»
2. Aggiungi a `docs/DECISIONI.md` le decisioni prese oggi (una riga nella tabella: data, decisione, motivazione). Non riscrivere quelle vecchie. Aggiorna `docs/DOMANDE-APERTE.md` solo se qualcosa è cambiato.
3. Se è cambiato codice dell'app, **segnala** (non correggere) se `APP_VERSION` in `js/version.js` non è stata aumentata o se `CLAUDE.md` non descrive più l'architettura.
4. **Non** toccare `README.md` né `CHANGELOG.md`. **Non** fare `git add`, commit né push. Non lanciare l'agente `git-readme`.
5. Rispondimi con 3 righe al massimo: cosa hai aggiornato e da dove ripartire.
6. Come ultima riga scrivi: «Ora puoi digitare `/clear` (poi `/stato` per ripartire). Commit e pubblicazione restano per il prossimo `/fine-sessione`.»
