import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Clock,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { EXERCISE_SUGGESTIONS } from '../lib/exercises';
import { triggerLightHaptic } from '../lib/haptics';
import { formatClock, generateId } from '../lib/utils';
import type { ActiveDraft, ExerciseItem, SetItem, WorkoutSetRemote } from '../types';

interface ActiveWorkoutProps {
  draft: ActiveDraft;
  defaultRestSec: number;
  autoStartRestTimer: boolean;
  vibrateEnabled: boolean;
  getLastSetsForExercise: (name: string) => { date: string; sets: WorkoutSetRemote[] } | null;
  onUpdateDraft: (updater: ActiveDraft | null | ((prev: ActiveDraft | null) => ActiveDraft | null)) => void;
  onStartRestTimer: (seconds: number) => void;
  onFinish: (draft: ActiveDraft) => Promise<void>;
  onMinimize: () => void;
  onDiscard: () => void;
}

export function ActiveWorkout({
  draft,
  defaultRestSec,
  autoStartRestTimer,
  vibrateEnabled,
  getLastSetsForExercise,
  onUpdateDraft,
  onStartRestTimer,
  onFinish,
  onMinimize,
  onDiscard,
}: ActiveWorkoutProps) {
  const [elapsedSec, setElapsedSec] = useState(() =>
    Math.max(0, Math.floor((Date.now() - new Date(draft.startedAt).getTime()) / 1000)),
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - new Date(draft.startedAt).getTime()) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [draft.startedAt]);

  const filteredSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return EXERCISE_SUGGESTIONS;
    return EXERCISE_SUGGESTIONS.filter(
      (s) => s.name.toLowerCase().includes(q) || s.group.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const totalCompleted = useMemo(
    () => draft.exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.completed).length, 0),
    [draft.exercises],
  );

  const addExercise = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    const prev = getLastSetsForExercise(clean);
    const defaultWeight = prev?.sets[0]?.peso_kg ? String(prev.sets[0].peso_kg) : '';
    const defaultReps = prev?.sets[0]?.ripetizioni ? String(prev.sets[0].ripetizioni) : '';

    const newExercise: ExerciseItem = {
      id: generateId(),
      name: clean,
      sets: [
        {
          id: generateId(),
          serie_num: 1,
          peso_kg: defaultWeight,
          ripetizioni: defaultReps,
          completed: false,
        },
      ],
    };

    onUpdateDraft((d) => (d ? { ...d, exercises: [...d.exercises, newExercise] } : d));
    setSearchQuery('');
    setPickerOpen(false);
  };

  const removeExercise = (exId: string) => {
    onUpdateDraft((d) =>
      d ? { ...d, exercises: d.exercises.filter((ex) => ex.id !== exId) } : d,
    );
  };

  const addSet = (exId: string) => {
    onUpdateDraft((d) => {
      if (!d) return d;
      return {
        ...d,
        exercises: d.exercises.map((ex) => {
          if (ex.id !== exId) return ex;
          const last = ex.sets[ex.sets.length - 1];
          const nextSet: SetItem = {
            id: generateId(),
            serie_num: ex.sets.length + 1,
            peso_kg: last?.peso_kg ?? '',
            ripetizioni: last?.ripetizioni ?? '',
            completed: false,
          };
          return { ...ex, sets: [...ex.sets, nextSet] };
        }),
      };
    });
  };

  const removeSet = (exId: string, setId: string) => {
    onUpdateDraft((d) => {
      if (!d) return d;
      return {
        ...d,
        exercises: d.exercises.map((ex) => {
          if (ex.id !== exId) return ex;
          const nextSets = ex.sets
            .filter((s) => s.id !== setId)
            .map((s, idx) => ({ ...s, serie_num: idx + 1 }));
          return { ...ex, sets: nextSets };
        }),
      };
    });
  };

  const updateSetField = (
    exId: string,
    setId: string,
    patch: Partial<Pick<SetItem, 'peso_kg' | 'ripetizioni' | 'note' | 'completed'>>,
  ) => {
    onUpdateDraft((d) => {
      if (!d) return d;
      return {
        ...d,
        exercises: d.exercises.map((ex) => {
          if (ex.id !== exId) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
          };
        }),
      };
    });
  };

  const toggleSetCompleted = (exId: string, s: SetItem) => {
    const nextDone = !s.completed;
    updateSetField(exId, s.id, { completed: nextDone });
    void triggerLightHaptic(vibrateEnabled);
    if (nextDone && autoStartRestTimer) {
      onStartRestTimer(defaultRestSec);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await onFinish(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-zinc-950 pb-36">
      {/* Header fisso comodo con una mano */}
      <header className="sticky top-0 z-20 border-b border-zinc-800/90 bg-zinc-950/95 px-3 pb-3 pt-safe backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <button
            type="button"
            onClick={onMinimize}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-zinc-300 active:bg-zinc-800"
            aria-label="Torna alla home (bozza salvata)"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <input
              type="text"
              value={draft.nome_workout}
              onChange={(e) =>
                onUpdateDraft((d) => (d ? { ...d, nome_workout: e.target.value } : d))
              }
              className="w-full bg-transparent text-center text-base font-bold text-zinc-50 focus:outline-none"
              placeholder="Nome allenamento"
            />
            <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1 font-mono text-emerald-400">
                <Clock className="h-3 w-3" />
                {formatClock(elapsedSec)}
              </span>
              <span>·</span>
              <span>{totalCompleted} serie fatte</span>
              <span>·</span>
              <span className="text-zinc-500">Bozza autosalvata</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleFinish}
            disabled={saving}
            className="rounded-xl bg-emerald-500 px-3.5 py-2 text-sm font-bold text-zinc-950 active:bg-emerald-400 disabled:opacity-60"
          >
            {saving ? '...' : 'Fine'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-3 pt-4">
        {draft.exercises.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
            <p className="text-sm font-medium text-zinc-300">Nessun esercizio ancora</p>
            <p className="mt-1 text-xs text-zinc-500">
              Tocca “Aggiungi esercizio” qui sotto per iniziare a registrare le serie.
            </p>
          </div>
        ) : (
          draft.exercises.map((ex) => {
            const last = getLastSetsForExercise(ex.name);
            return (
              <section
                key={ex.id}
                className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/75"
              >
                <div className="flex items-start justify-between gap-2 border-b border-zinc-800/80 px-4 py-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-zinc-100">{ex.name}</h3>
                    {last && (
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        Ultima volta ({last.date}):{' '}
                        {last.sets
                          .slice(0, 3)
                          .map((s) => `${s.peso_kg}kg×${s.ripetizioni}`)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeExercise(ex.id)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 active:bg-red-500/15 active:text-red-400"
                    aria-label={`Rimuovi ${ex.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="px-3 py-2">
                  <div className="grid grid-cols-[36px_1fr_1fr_48px_30px] items-center gap-2 px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    <span className="text-center">#</span>
                    <span className="text-center">Kg</span>
                    <span className="text-center">Reps</span>
                    <span className="text-center">Fatta</span>
                    <span />
                  </div>

                  <div className="space-y-2">
                    {ex.sets.map((s, idx) => (
                      <div
                        key={s.id}
                        className={`grid grid-cols-[36px_1fr_1fr_48px_30px] items-center gap-2 rounded-2xl px-1 py-1 transition-colors ${
                          s.completed ? 'bg-emerald-500/10' : ''
                        }`}
                      >
                        <span className="text-center font-mono text-xs font-semibold text-zinc-400">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={s.peso_kg}
                          onChange={(e) =>
                            updateSetField(ex.id, s.id, { peso_kg: e.target.value })
                          }
                          placeholder={last?.sets[idx]?.peso_kg ? String(last.sets[idx].peso_kg) : '0'}
                          className="h-11 w-full rounded-xl border border-zinc-700/80 bg-zinc-950 px-2 text-center font-mono text-base font-semibold text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          value={s.ripetizioni}
                          onChange={(e) =>
                            updateSetField(ex.id, s.id, { ripetizioni: e.target.value })
                          }
                          placeholder={
                            last?.sets[idx]?.ripetizioni
                              ? String(last.sets[idx].ripetizioni)
                              : '0'
                          }
                          className="h-11 w-full rounded-xl border border-zinc-700/80 bg-zinc-950 px-2 text-center font-mono text-base font-semibold text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => toggleSetCompleted(ex.id, s)}
                          aria-label={s.completed ? 'Segna serie da fare' : 'Segna serie completata'}
                          className={`mx-auto flex h-11 w-11 items-center justify-center rounded-xl transition-all active:scale-95 ${
                            s.completed
                              ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-900/50'
                              : 'border border-zinc-700 bg-zinc-800/80 text-zinc-400'
                          }`}
                        >
                          <Check className="h-5 w-5" strokeWidth={2.8} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSet(ex.id, s.id)}
                          className="mx-auto flex h-8 w-7 items-center justify-center rounded-lg text-zinc-600 active:text-red-400"
                          aria-label="Rimuovi serie"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => addSet(ex.id)}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-800/80 py-2.5 text-xs font-semibold text-zinc-200 active:bg-zinc-700"
                  >
                    <Plus className="h-4 w-4" />
                    Aggiungi serie
                  </button>
                </div>
              </section>
            );
          })
        )}

        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 py-3.5 text-sm font-bold text-emerald-300 active:bg-emerald-500/20"
        >
          <Plus className="h-5 w-5" />
          Aggiungi esercizio
        </button>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Note allenamento (opzionale)
          </label>
          <textarea
            rows={2}
            value={draft.note}
            onChange={(e) =>
              onUpdateDraft((d) => (d ? { ...d, note: e.target.value } : d))
            }
            placeholder="Es. Sensazioni, pump, carichi da aumentare la prossima volta..."
            className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="pt-2">
          {!confirmDiscard ? (
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              className="w-full py-2.5 text-xs font-medium text-red-400/90 active:text-red-300"
            >
              Annulla ed elimina bozza
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3">
              <span className="text-xs text-red-200">Eliminare la sessione in corso?</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={onDiscard}
                  className="rounded-xl bg-red-500 px-3 py-1.5 text-xs font-bold text-zinc-950"
                >
                  Elimina
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modale selezione esercizio */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm">
          <div className="mx-auto flex max-h-[82vh] w-full max-w-lg flex-col rounded-t-3xl border border-zinc-800 bg-zinc-900 pb-safe">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5">
              <h3 className="text-base font-bold text-zinc-100">Aggiungi esercizio</h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-xl bg-zinc-800 p-2 text-zinc-300"
                aria-label="Chiudi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (searchQuery.trim()) addExercise(searchQuery);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cerca o scrivi un nuovo esercizio..."
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                {searchQuery.trim() && (
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-zinc-950"
                  >
                    Aggiungi
                  </button>
                )}
              </form>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-4">
              <div className="space-y-1.5">
                {filteredSuggestions.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => addExercise(s.name)}
                    className="flex w-full items-center justify-between rounded-2xl border border-zinc-800/80 bg-zinc-950/70 px-4 py-3 text-left active:border-emerald-500/50 active:bg-zinc-800"
                  >
                    <span className="text-sm font-medium text-zinc-100">{s.name}</span>
                    <span className="rounded-lg bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-400">
                      {s.group}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
