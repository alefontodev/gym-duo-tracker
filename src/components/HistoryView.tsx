import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock3,
  RefreshCw,
  UploadCloud,
  X,
} from 'lucide-react';
import { calcWorkoutStats, formatItalianDate, formatTimeFromISO, formatVolume } from '../lib/utils';
import type { AppSettings, Workout } from '../types';

export type HistoryScope = 'mine' | 'friend' | 'all';

interface HistoryViewProps {
  settings: AppSettings;
  workouts: Workout[];
  scope: HistoryScope;
  onScopeChange: (scope: HistoryScope) => void;
  isRefreshing: boolean;
  isSyncing: boolean;
  pendingCount: number;
  onRefresh: () => void;
  onSyncNow: () => void;
  onSelectWorkout: (workout: Workout) => void;
}

export function HistoryView({
  settings,
  workouts,
  scope,
  onScopeChange,
  isRefreshing,
  isSyncing,
  pendingCount,
  onRefresh,
  onSyncNow,
  onSelectWorkout,
}: HistoryViewProps) {
  const [dateFilter, setDateFilter] = useState('');
  const [friendNameFilter, setFriendNameFilter] = useState('');

  const me = settings.userName.trim().toLowerCase();

  const friendNames = useMemo(() => {
    const names = new Set<string>();
    for (const w of workouts) {
      if (me && w.utente.trim().toLowerCase() !== me) {
        names.add(w.utente.trim());
      }
    }
    return Array.from(names).sort();
  }, [workouts, me]);

  const filtered = useMemo(() => {
    return workouts.filter((w) => {
      const userLower = w.utente.trim().toLowerCase();
      if (scope === 'mine' && me && userLower !== me) return false;
      if (scope === 'friend') {
        if (me && userLower === me) return false;
        if (friendNameFilter && w.utente.trim() !== friendNameFilter) return false;
      }
      if (dateFilter && w.data !== dateFilter) return false;
      return true;
    });
  }, [workouts, scope, me, friendNameFilter, dateFilter]);

  return (
    <div className="mx-auto w-full max-w-lg space-y-4 px-4 pt-safe pb-nav-safe">
      <header className="flex items-center justify-between gap-2 pt-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Storico</h1>
          <p className="text-xs text-zinc-400">
            {settings.lastRemoteFetchAt
              ? `Aggiornato alle ${formatTimeFromISO(settings.lastRemoteFetchAt)}`
              : 'Dati locali e foglio condiviso'}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-semibold text-zinc-100 active:bg-zinc-800 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 text-emerald-400 ${isRefreshing ? 'animate-spin' : ''}`} />
          Aggiorna
        </button>
      </header>

      {/* Tabs I miei / Amico / Tutti */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-zinc-900 p-1 border border-zinc-800">
        {(
          [
            { id: 'mine', label: 'I miei' },
            { id: 'friend', label: 'Amico' },
            { id: 'all', label: 'Tutti' },
          ] as Array<{ id: HistoryScope; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onScopeChange(tab.id)}
            className={`rounded-xl py-2 text-xs font-bold transition-colors ${
              scope === tab.id
                ? 'bg-emerald-500 text-zinc-950'
                : 'text-zinc-400 active:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filtri rapidi per data e utente amico */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex flex-1 items-center">
          <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-500" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-8 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="absolute right-2 rounded-lg p-1 text-zinc-400"
              aria-label="Rimuovi filtro data"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {scope === 'friend' && friendNames.length > 1 && (
          <select
            value={friendNameFilter}
            onChange={(e) => setFriendNameFilter(e.target.value)}
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="">Tutti gli amici</option>
            {friendNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </div>

      {pendingCount > 0 && (
        <button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing}
          className="flex w-full items-center justify-between rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-200"
        >
          <span className="inline-flex items-center gap-2">
            <UploadCloud className="h-4 w-4 text-amber-400" />
            {pendingCount === 1
              ? '1 allenamento ancora da inviare al foglio'
              : `${pendingCount} allenamenti ancora da inviare al foglio`}
          </span>
          <span className="font-bold text-amber-300">
            {isSyncing ? 'Invio...' : 'Sincronizza'}
          </span>
        </button>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <p className="text-sm font-medium text-zinc-300">
            {scope === 'friend'
              ? 'Nessun allenamento del tuo amico trovato'
              : 'Nessun allenamento trovato'}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {scope === 'friend'
              ? 'Premi "Aggiorna" in alto per scaricare i dati più recenti dal Foglio Google.'
              : 'Completa un allenamento o modifica i filtri attivi.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((w) => {
            const stats = calcWorkoutStats(w);
            const isMine = !me || w.utente.trim().toLowerCase() === me;
            return (
              <button
                key={w.workout_id}
                type="button"
                onClick={() => onSelectWorkout(w)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3.5 text-left active:border-emerald-500/50"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-semibold ${
                        isMine
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {w.utente}
                    </span>
                    <span className="text-zinc-400">{formatItalianDate(w.data)}</span>
                    {w.syncStatus === 'synced' && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    )}
                    {w.syncStatus === 'pending' && (
                      <span className="inline-flex items-center gap-0.5 text-amber-400">
                        <Clock3 className="h-3 w-3" /> In coda
                      </span>
                    )}
                    {w.syncStatus === 'error' && (
                      <span className="inline-flex items-center gap-0.5 text-red-400">
                        <AlertCircle className="h-3 w-3" /> Errore sync
                      </span>
                    )}
                  </div>

                  <p className="mt-1 truncate text-base font-bold text-zinc-100">
                    {w.nome_workout}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {stats.totalExercises} esercizi · {stats.totalSets} serie ·{' '}
                    {formatVolume(stats.totalVolumeKg)}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
