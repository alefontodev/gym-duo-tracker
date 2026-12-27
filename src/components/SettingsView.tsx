import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Save,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { normalizeUrl, pingBackend } from '../lib/api';
import { parseHevyCsv } from '../lib/hevyImport';
import type { AppSettings, Workout } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  workouts: Workout[];
  onSaveSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onImportWorkouts: (items: Workout[]) => Promise<void>;
  onToast: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

export function SettingsView({
  settings,
  workouts,
  onSaveSettings,
  onImportWorkouts,
  onToast,
}: SettingsViewProps) {
  const [userName, setUserName] = useState(settings.userName);
  const [webAppUrl, setWebAppUrl] = useState(settings.webAppUrl);
  const [secretToken, setSecretToken] = useState(settings.secretToken);
  const [defaultRestSec, setDefaultRestSec] = useState(settings.defaultRestSec);
  const [autoStartRestTimer, setAutoStartRestTimer] = useState(settings.autoStartRestTimer);
  const [soundEnabled, setSoundEnabled] = useState(settings.soundEnabled);
  const [vibrateEnabled, setVibrateEnabled] = useState(settings.vibrateEnabled);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [syncHevyToSheet, setSyncHevyToSheet] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSave = async () => {
    const cleanUrl = normalizeUrl(webAppUrl);
    setWebAppUrl(cleanUrl);
    await onSaveSettings({
      userName: userName.trim() || 'Io',
      webAppUrl: cleanUrl,
      secretToken: secretToken.trim(),
      defaultRestSec: Math.max(15, Math.min(600, Number(defaultRestSec) || 90)),
      autoStartRestTimer,
      soundEnabled,
      vibrateEnabled,
    });
    onToast('Impostazioni salvate!', 'success');
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const cleaned = normalizeUrl(webAppUrl);
    if (cleaned && cleaned !== webAppUrl) setWebAppUrl(cleaned);
    const res = await pingBackend(cleaned || webAppUrl, secretToken);
    setTestResult(res);
    if (res.ok) {
      // Salviamo automaticamente l'URL validato così non rischi di dimenticarlo
      await onSaveSettings({
        webAppUrl: res.normalizedUrl || cleaned,
        secretToken: secretToken.trim(),
        userName: userName.trim() || 'Io',
      });
    }
    setTesting(false);
  };

  const handleHevyFileChange = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = parseHevyCsv(text, userName.trim() || settings.userName || 'Io', syncHevyToSheet);
      if (res.workouts.length === 0) {
        onToast(res.message, 'error');
        return;
      }
      await onImportWorkouts(res.workouts);
      onToast(
        syncHevyToSheet
          ? `${res.message} Messi in coda per l’invio al foglio.`
          : `${res.message} Salvati in locale.`,
        'success',
      );
    } catch {
      onToast('Impossibile leggere il file CSV selezionato.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportJson = () => {
    try {
      const blob = new Blob([JSON.stringify(workouts, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gymduo-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onToast('Backup JSON esportato!', 'success');
    } catch {
      onToast('Impossibile esportare il backup su questo dispositivo.', 'error');
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg space-y-5 px-4 pt-safe pb-nav-safe">
      <header className="pt-1">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Impostazioni</h1>
        <p className="text-xs text-zinc-400">Profilo locale, Google Sheets, Hevy e timer</p>
      </header>

      <section className="space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/75 p-4">
        <h2 className="text-sm font-bold text-zinc-100">Profilo & Backend Google Sheets</h2>

        <div>
          <label className="mb-1 block text-xs font-semibold text-zinc-400">Il tuo nome</label>
          <input
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            placeholder="Es. Marco"
            className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-zinc-400">
            URL Web App (Apps Script)
          </label>
          <input
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={webAppUrl}
            onChange={(e) => {
              setWebAppUrl(e.target.value);
              setTestResult(null);
            }}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-zinc-400">
            Token segreto condiviso
          </label>
          <input
            type="password"
            value={secretToken}
            onChange={(e) => {
              setSecretToken(e.target.value);
              setTestResult(null);
            }}
            placeholder="Lo stesso token in Code.gs"
            className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleTest}
          disabled={testing}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-800 py-2.5 text-sm font-semibold text-zinc-100 active:bg-zinc-700 disabled:opacity-60"
        >
          {testing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          )}
          Testa connessione
        </button>

        {testResult && (
          <div
            className={`flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
              testResult.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/30 bg-red-500/10 text-red-300'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span className="break-words">{testResult.message}</span>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/75 p-4">
        <h2 className="text-sm font-bold text-zinc-100">Timer di recupero</h2>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Durata predefinita (secondi)
          </label>
          <div className="flex flex-wrap gap-2">
            {[60, 90, 120, 180].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setDefaultRestSec(sec)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                  defaultRestSec === sec
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {sec}s
              </button>
            ))}
            <input
              type="number"
              min={15}
              max={600}
              value={defaultRestSec}
              onChange={(e) => setDefaultRestSec(Number(e.target.value) || 90)}
              className="w-20 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-center text-xs text-zinc-100"
            />
          </div>
        </div>

        <ToggleRow
          label="Avvio automatico timer"
          description="Parte quando spunti una serie come completata"
          checked={autoStartRestTimer}
          onChange={setAutoStartRestTimer}
        />
        <ToggleRow
          label="Vibrazione a fine recupero"
          description="Usa il feedback tattile del telefono"
          checked={vibrateEnabled}
          onChange={setVibrateEnabled}
        />
        <ToggleRow
          label="Suono a fine recupero"
          description="Doppio bip acustico leggero"
          checked={soundEnabled}
          onChange={setSoundEnabled}
        />
      </section>

      <button
        type="button"
        onClick={() => void handleSave()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-base font-bold text-zinc-950 active:bg-emerald-400"
      >
        <Save className="h-5 w-5" />
        Salva impostazioni
      </button>

      {/* Importa CSV da Hevy */}
      <section className="space-y-3 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-4">
        <div>
          <h2 className="text-sm font-bold text-zinc-100">Importa storico da Hevy (CSV)</h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            In Hevy: Profilo → Impostazioni → Esporta e importa dati → Esporta allenamenti.
          </p>
        </div>

        <ToggleRow
          label="Invia anche al Foglio Google"
          description="Metti gli allenamenti importati in coda per sincronizzarli"
          checked={syncHevyToSheet}
          onChange={setSyncHevyToSheet}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => void handleHevyFileChange(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-800 py-2.5 text-sm font-semibold text-zinc-100 active:bg-zinc-700"
        >
          <Upload className="h-4 w-4 text-emerald-400" />
          Seleziona file CSV di Hevy
        </button>
      </section>

      <section className="rounded-3xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-zinc-200">Backup locale</p>
            <p className="text-xs text-zinc-500">
              {workouts.length} allenamenti salvati sul telefono
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 active:bg-zinc-700"
          >
            <Download className="h-4 w-4" />
            Esporta JSON
          </button>
        </div>
      </section>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 text-left"
    >
      <div>
        <p className="text-sm font-medium text-zinc-100">{label}</p>
        <p className="text-xs text-zinc-500">{description}</p>
      </div>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-emerald-500' : 'bg-zinc-700'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </span>
    </button>
  );
}
