# GymDuo — Tracciamento Allenamenti Condivisi (Android / Google Sheets)

App mobile **local-first**, a **costo zero**, costruita con **React + Vite + Tailwind CSS + Capacitor** e sincronizzata tramite un **Foglio Google condiviso** esposto con **Google Apps Script**.

## Struttura del progetto
- `backend/Code.gs` — Google Apps Script pronto da copiare nel tuo Foglio Google.
- `backend/SETUP.md` — Guida passo-passo per pubblicare la Web App.
- `src/` — Frontend React ottimizzato per uso mobile (dark mode, una mano, offline-first).
- `android/` — Progetto Android generato da Capacitor.
- `.github/workflows/build-apk.yml` — Workflow gratuito opzionale per compilare l'`.apk` su GitHub senza installare Android Studio.

## Comandi principali (Windows PowerShell)
```powershell
npm.cmd install
npm.cmd run build
npx.cmd cap sync android
```

## Compilazione APK debug in locale
Richiede **JDK 21** (o JDK 17) e **Android SDK** (es. tramite Android Studio):
```powershell
cd android
.\gradlew.bat assembleDebug
```
L'APK viene generato in:
`android\app\build\outputs\apk\debug\app-debug.apk`
