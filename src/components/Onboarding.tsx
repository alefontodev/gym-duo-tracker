import { useState } from 'react';
import { ArrowRight, CheckCircle2, Dumbbell, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { normalizeUrl, pingBackend } from '../lib/api';
import type { AppSettings } from '../types';

interface OnboardingProps {
  initialSettings: AppSettings;
  onComplete: (patch: Partial<AppSettings>) => Promise<void>;
}

export function Onboarding({ initialSettings, onComplete }: OnboardingProps) {
  const [userName, setUserName] = useState(initialSettings.userName || '');
  const [webAppUrl, setWebAppUrl] = useState(initialSettings.webAppUrl || '');
  const [secretToken, setSecretToken] = useState(initialSettings.secretToken || '');
  const [testing, setTesting] = useState(false);
  const [testStatus, setTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [error, setError] = useState('');

  const handleTest = async () => {
    setTesting(true);
    setTestStatus(null);
    const cleaned = normalizeUrl(webAppUrl);
    if (cleaned && cleaned !== webAppUrl) setWebAppUrl(cleaned);
    const res = await pingBackend(cleaned || webAppUrl, secretToken);
    setTestStatus(res);
    setTesting(false);
  };

  const handleSubmit = async (skipCloud = false) => {
    const cleanName = userName.trim();
    if (!cleanName) {
      setError('Inserisci il tuo nome (es. Marco o Luca) per distinguere gli allenamenti.');
      return;
    }
    setError('');

    await onComplete({
      userName: cleanName,
      webAppUrl: skipCloud ? '' : normalizeUrl(webAppUrl),
      secretToken: skipCloud ? '' : secretToken.trim(),
      onboardingCompleted: true,
    });
  };

  return (
    <div className="min-h-full bg-zinc-950 px-5 pt-safe pb-safe flex flex-col justify-center">
      <div className="mx-auto w-full max-w-md py-6">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Dumbbell className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-50">GymDuo</h1>
            <p className="text-xs text-zinc-400">
              Allenamenti condivisi gratis su Google Sheets
            </p>
          </div>
        </div>

        <div className="space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5 shadow-xl">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Il tuo nome
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => {
                setUserName(e.target.value);
                setError('');
              }}
              placeholder="Es. Marco"
              className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />
            <div className="mt-2 flex gap-2">
              {['User A', 'User B'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUserName(preset)}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-400 active:border-emerald-500 active:text-emerald-300"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-zinc-800/80 pt-4 space-y-4">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Collega il Foglio Google condiviso (modificabile poi dalle Impostazioni)</span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                URL Web App Apps Script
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
                  setTestStatus(null);
                }}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                Token segreto condiviso
              </label>
              <input
                type="password"
                value={secretToken}
                onChange={(e) => {
                  setSecretToken(e.target.value);
                  setTestStatus(null);
                }}
                placeholder="Lo stesso impostato in Code.gs"
                className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {(webAppUrl.trim() || secretToken.trim()) && (
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-800/80 py-2.5 text-sm font-medium text-zinc-200 active:bg-zinc-700 disabled:opacity-60"
              >
                {testing && <Loader2 className="h-4 w-4 animate-spin" />}
                Testa connessione
              </button>
            )}

            {testStatus && (
              <div
                className={`flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-xs ${
                  testStatus.ok
                    ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                    : 'bg-red-500/10 text-red-300 border border-red-500/30'
                }`}
              >
                {testStatus.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{testStatus.message}</span>
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-300 border border-red-500/30">
              {error}
            </p>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleSubmit(false)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-base font-bold text-zinc-950 active:bg-emerald-400"
            >
              Inizia ad allenarti
              <ArrowRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => void handleSubmit(true)}
              className="w-full py-2 text-xs font-medium text-zinc-400 active:text-zinc-200"
            >
              Continua offline (configuro Google Sheets più tardi)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
