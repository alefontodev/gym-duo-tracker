import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  calcWorkoutStats,
  formatDuration,
  formatItalianDate,
  formatTimeFromISO,
  formatVolume,
} from '../lib/utils';
import type { Workout } from '../types';

interface WorkoutDetailProps {
  workout: Workout;
  isMine: boolean;
  onBack: () => void;
  onRetrySync: () => void;
  onSaveAsTemplate: () => void;
  onDeleteLocal: () => void;
}

export function WorkoutDetail({
  workout,
  isMine,
  onBack,
  onRetrySync,
  onSaveAsTemplate,
  onDeleteLocal,
}: WorkoutDetailProps) {
  const stats = calcWorkoutStats(workout);

  return (
    <div className="min-h-full bg-zinc-950 pb-24">
      <header className="sticky top-0 z-20 border-b border-zinc-800/90 bg-zinc-950/95 px-3 pb-3 pt-safe backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-zinc-300 active:bg-zinc-800"
            aria-label="Indietro"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-zinc-50">{workout.nome_workout}</h1>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                  isMine ? 'bg-emerald-500/15 text-emerald-300' : 'bg-sky-500/15 text-sky-300'
                }`}
              >
                {workout.utente}
              </span>
              <span>{formatItalianDate(workout.data)}</span>
              {workout.timestamp && <span>· {formatTimeFromISO(workout.timestamp)}</span>}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {/* Stato sincronizzazione */}
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
            workout.syncStatus === 'synced'
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
              : workout.syncStatus === 'pending'
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                : 'border-red-500/35 bg-red-500/10 text-red-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {workout.syncStatus === 'synced' && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            {workout.syncStatus === 'pending' && (
              <Clock3 className="h-4 w-4 shrink-0 text-amber-400" />
            )}
            {workout.syncStatus === 'error' && (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            )}
            <div>
              <p className="font-semibold">
                {workout.syncStatus === 'synced'
                  ? 'Sincronizzato sul Foglio Google'
                  : workout.syncStatus === 'pending'
                    ? 'In attesa di sincronizzazione'
                    : 'Errore durante la sincronizzazione'}
              </p>
              {workout.lastSyncError && (
                <p className="mt-0.5 text-[11px] opacity-90">{workout.lastSyncError}</p>
              )}
            </div>
          </div>
          {workout.syncStatus !== 'synced' && (
            <button
              type="button"
              onClick={onRetrySync}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-zinc-950/60 px-3 py-1.5 font-semibold"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Invia
            </button>
          )}
        </div>

        {/* Statistiche compatte */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
            <p className="text-[10px] font-semibold uppercase text-zinc-500">Serie</p>
            <p className="mt-0.5 text-lg font-bold text-zinc-100">{stats.totalSets}</p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
            <p className="text-[10px] font-semibold uppercase text-zinc-500">Volume</p>
            <p className="mt-0.5 text-lg font-bold text-emerald-400">
              {formatVolume(stats.totalVolumeKg)}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
            <p className="text-[10px] font-semibold uppercase text-zinc-500">Durata</p>
            <p className="mt-0.5 text-lg font-bold text-zinc-100">
              {formatDuration(workout.durationSec)}
            </p>
          </div>
        </div>

        {workout.note && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Note</p>
            <p className="mt-1 text-sm text-zinc-200">{workout.note}</p>
          </div>
        )}

        {/* Lista esercizi e serie */}
        <div className="space-y-3">
          {workout.exercises.map((ex, i) => (
            <section
              key={`${ex.name}-${i}`}
              className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/75"
            >
              <div className="border-b border-zinc-800/80 px-4 py-3">
                <h2 className="text-base font-bold text-zinc-100">{ex.name}</h2>
                {ex.note && <p className="mt-0.5 text-xs text-zinc-400">{ex.note}</p>}
              </div>
              <div className="divide-y divide-zinc-800/50 px-4">
                {ex.sets.map((s) => (
                  <div
                    key={s.serie_num}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-zinc-500">Serie {s.serie_num}</span>
                      {s.setType === 'warmup' && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          W
                        </span>
                      )}
                      {s.setType === 'drop' && (
                        <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                          D
                        </span>
                      )}
                      {s.setType === 'failure' && (
                        <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                          F
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 font-mono font-semibold text-zinc-100">
                      <span>{s.peso_kg} kg</span>
                      <span className="text-zinc-600">×</span>
                      <span className="text-emerald-400">{s.ripetizioni} rip</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <p className="text-center font-mono text-[10px] text-zinc-600">
          ID: {workout.workout_id}
        </p>

        <button
          type="button"
          onClick={onSaveAsTemplate}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 py-3 text-xs font-bold text-emerald-300 active:bg-emerald-500/20"
        >
          <BookmarkPlus className="h-4 w-4" />
          Usa come scheda locale
        </button>

        <button
          type="button"
          onClick={onDeleteLocal}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 py-3 text-xs font-medium text-red-400 active:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" />
          Rimuovi copia locale dal telefono
        </button>
      </main>
    </div>
  );
}
