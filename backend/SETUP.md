# Configurazione Backend (Google Sheets + Apps Script)

Questa guida ti permette di creare il database gratuito condiviso in circa 2 minuti.

## 1. Crea il Foglio Google
1. Vai su [Google Sheets](https://sheets.google.com) e crea un nuovo foglio vuoto.
2. Rinominalo ad esempio **GymDuo - Allenamenti**.
3. *(Opzionale)* Clicca **Condividi** se vuoi che anche il tuo amico possa vederlo o modificarlo direttamente su Google Sheets (non è nemmeno obbligatorio per usare l'app, ma è comodo come backup).

## 2. Inserisci il codice `Code.gs`
1. Nel Foglio Google vai su **Estensioni → Apps Script**.
2. Cancella il codice esistente (`function myFunction() {}`).
3. Copia tutto il contenuto di [`Code.gs`](./Code.gs) e incollalo nell'editor.
4. Nella riga `var DEFAULT_SECRET_TOKEN = 'CAMBIA_QUESTO_TOKEN_SEGRETO';`, sostituisci la stringa con un codice segreto scelto da te (es. `gymduo_2026_xK9pL2mQ7r`).
5. Premi **Salva** (`Ctrl+S`).
6. *(Consigliato)* Nel menu a tendina in alto seleziona `inizializzaFoglio` e premi **Esegui**: così accetti subito i permessi e vedrai comparire automaticamente il foglio `Allenamenti` con tutte le colonne!

## 3. Pubblica come Web App
1. In alto a destra clicca **Esegui il deployment → Nuovo deployment**.
2. Clicca sull'icona dell'ingranaggio accanto a "Seleziona tipo" e scegli **App web**.
3. Compila i campi così:
   - **Descrizione**: `GymDuo API v1`
   - **Esegui come**: `Me (<la tua email>)`
   - **Chi ha accesso**: `Chiunque` *(obbligatorio per consentire all'app Android di leggere/scrivere senza login OAuth)*
4. Clicca **Esegui il deployment** (se chiede di autorizzare l'accesso: *Avanzate → Vai a ... (non sicuro) → Consenti*, è il tuo script personale).
5. Copia l'**URL dell'app web** (finisce sempre con `/exec`).

## 4. Collega l'app GymDuo
Apri l'app sul tuo telefono e su quello del tuo amico e inserisci:
- Il tuo nome (es. `Marco` / `Luca`)
- L'URL `/exec` copiato sopra
- Lo stesso `SECRET_TOKEN`

> **Suggerimento:** se in futuro modifichi `Code.gs`, per rendere attive le modifiche devi andare su **Esegui il deployment → Gestisci deployment → icona matita → Versione: Nuova versione → Esegui il deployment**. L'URL rimane invariato.
