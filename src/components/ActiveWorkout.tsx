import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Clock,
  MessageSquare,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { triggerLightHaptic } from '../lib/haptics';
import { formatClock, generateId } from '../lib/utils';
import type {
  ActiveDraft,
  EquipmentType,
  ExerciseCatalogItem,
  ExerciseItem,
  MuscleGroup,
  SetItem,
  SetType,
  WorkoutSetRemote,
} from '../types';
import { ExercisePickerModal } from './ExercisePickerModal';

interface ActiveWorkoutProps {
  draft: ActiveDraft;
  allExercises: ExerciseCatalogItem[];
  defaultRestSec: number;
  autoStartRestTimer: boolean;
  vibrateEnabled: boolean;
  getLastSetsForExercise: (name: string) => { date: string; sets: WorkoutSetRemote[] } | null;
  onCreateCustomExercise: (
    name: string,
    group: MuscleGroup,
    equipment: EquipmentType,
  ) => ExerciseCatalogItem;
  onDeleteCustomExercise: (id: string) => void;
  onUpdateDraft: (
    updater: ActiveDraft | null | ((prev: ActiveDraft | null) => ActiveDraft | null),
  ) => void;
  onStartRestTimer: (seconds: number) => void;
  onFinish: (draft: ActiveDraft) => Promise<void>;
  onMinimize: () => void;
  onDiscard: () => void;
}

const SET_TYPE_ORDER: SetType[] = ['normal', 'warmup', 'drop', 'failure'];

function setTypeBadge(type: SetType | undefined, idx: number): { label: string; className: string } {
  switch (type) {
    case 'warmup':
      return {
        label: 'W',
        className: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40',
      };
    case 'drop':
      return {
        label: 'D',
        className: 'bg-purple-500/20 text-purple-300 ring-1 ring-purple-500/40',
      };
    case 'failure':
      return {
        label: 'F',
        className: 'bg-red-500/20 text-red-300 ring-1 ring-red-500/40',
      };
    default:
      return {
        label: String(idx + 1),
        className: 'bg-zinc-800 text-zinc-300',
      };
  }
}

export function ActiveWorkout({
  draft,
  allExercises,
  defaultRestSec,
  autoStartRestTimer,
  vibrateEnabled,
  getLastSetsForExercise,
  onCreateCustomExercise,
  onDeleteCustomExercise,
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
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [openNoteExId, setOpenNoteExId] = useState<string | null>(null);
  const [openRestExId, setOpenRestExId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec(
        Math.max(0, Math.floor((Date.now() - new Date(draft.startedAt).getTime()) / 1000)),
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [draft.startedAt]);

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
          setType: 'normal',
        },
      ],
    };

    onUpdateDraft((d) => (d ? { ...d, exercises: [...d.exercises, newExercise] } : d));
    setPickerOpen(false);
  };

  const removeExercise = (exId: string) => {
    onUpdateDraft((d) =>
      d ? { ...d, exercises: d.exercises.filter((ex) => ex.id !== exId) } : d,
    );
  };

  const updateExerciseMeta = (exId: string, patch: Partial<Pick<ExerciseItem, 'note' | 'restSec'>>) => {
    onUpdateDraft((d) =>
      d
        ? {
            ...d,
            exercises: d.exercises.map((ex) => (ex.id === exId ? { ...ex, ...patch } : ex)),
          }
        : d,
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
            setType: 'normal',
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
    patch: Partial<Pick<SetItem, 'peso_kg' | 'ripetizioni' | 'note' | 'completed' | 'setType'>>,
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

  const cycleSetType = (exId: string, s: SetItem) => {
    const curr = s.setType || 'normal';
    const next = SET_TYPE_ORDER[(SET_TYPE_ORDER.indexOf(curr) + 1) % SET_TYPE_ORDER.length];
    updateSetField(exId, s.id, { setType: next });
    void triggerLightHaptic(vibrateEnabled);
  };

  const toggleSetCompleted = (ex: ExerciseItem, s: SetItem) => {
    const nextDone = !s.completed;
    updateSetField(ex.id, s.id, { completed: nextDone });
    void triggerLightHaptic(vibrateEnabled);
    if (nextDone && autoStartRestTimer) {
      onStartRestTimer(ex.restSec && ex.restSec >= 5 ? ex.restSec : defaultRestSec);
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
              <span className="text-zinc-500">Autosalvata</span>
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
        <p className="text-center text-[10px] text-zinc-500">
          Tocca il numero di serie per cambiare tipo:{' '}
          <span className="font-semibold text-amber-300">W</span> riscaldamento ·{' '}
          <span className="font-semibold text-purple-300">D</span> dropset ·{' '}
          <span className="font-semibold text-red-300">F</span> cedimento
        </p>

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
            const showNote = openNoteExId === ex.id || Boolean(ex.note);
            const showRest = openRestExId === ex.id;
            const effectiveRest = ex.restSec && ex.restSec >= 5 ? ex.restSec : defaultRestSec;

            return (
              <section
                key={ex.id}
                className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/75"
              >
                <div className="flex items-start justify-between gap-2 border-b border-zinc-800/80 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-zinc-100">{ex.name}</h3>
                    {last && (
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        Ultima ({last.date}):{' '}
                        {last.sets
                          .slice(0, 3)
                          .map((s) => `${s.peso_kg}kg×${s.ripetizioni}`)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setOpenRestExId(showRest ? null : ex.id)}
                      className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-mono font-semibold ${
                        ex.restSec
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'text-zinc-500 active:bg-zinc-800'
                      }`}
                      aria-label="Recupero esercizio"
                    >
                      <Timer className="h-3.5 w-3.5" />
                      {effectiveRest}s
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenNoteExId(openNoteExId === ex.id ? null : ex.id)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                        ex.note
                          ? 'bg-sky-500/15 text-sky-300'
                          : 'text-zinc-500 active:bg-zinc-800'
                      }`}
                      aria-label="Nota esercizio"
                    >
                      <MessageSquare className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeExercise(ex.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 active:bg-red-500/15 active:text-red-400"
                      aria-label={`Rimuovi ${ex.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {showRest && (
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-800/70 bg-zinc-950/60 px-3 py-2">
                    <span className="text-[11px] text-zinc-400 mr-1">Recupero:</span>
                    {[60, 90, 120, 150, 180, 240].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          updateExerciseMeta(ex.id, { restSec: sec });
                          setOpenRestExId(null);
                        }}
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          ex.restSec === sec
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                    {ex.restSec && (
                      <button
                        type="button"
                        onClick={() => {
                          updateExerciseMeta(ex.id, { restSec: undefined });
                          setOpenRestExId(null);
                        }}
                        className="rounded-lg px-2 py-1 text-[11px] text-zinc-500"
                      >
                        Default
                      </button>
                    )}
                  </div>
                )}

                {showNote && (
                  <div className="border-b border-zinc-800/70 bg-zinc-950/40 px-3 py-2">
                    <input
                      type="text"
                      value={ex.note || ''}
                      onChange={(e) => updateExerciseMeta(ex.id, { note: e.target.value })}
                      placeholder="Nota per questo esercizio (es. presa stretta, fermo 1s)..."
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                )}

                <div className="px-3 py-2">
                  <div className="grid grid-cols-[40px_1fr_1fr_48px_28px] items-center gap-2 px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    <span className="text-center">Tipo</span>
                    <span className="text-center">Kg</span>
                    <span className="text-center">Reps</span>
                    <span className="text-center">Fatta</span>
                    <span />
                  </div>

                  <div className="space-y-2">
                    {ex.sets.map((s, idx) => {
                      const badge = setTypeBadge(s.setType, idx);
                      return (
                        <div
                          key={s.id}
                          className={`grid grid-cols-[40px_1fr_1fr_48px_28px] items-center gap-2 rounded-2xl px-1 py-1 transition-colors ${
                            s.completed ? 'bg-emerald-500/10' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => cycleSetType(ex.id, s)}
                            className={`mx-auto flex h-9 w-9 items-center justify-center rounded-xl font-mono text-xs font-bold active:scale-95 ${badge.className}`}
                            aria-label="Cambia tipo serie"
                          >
                            {badge.label}
                          </button>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={s.peso_kg}
                            onChange={(e) =>
                              updateSetField(ex.id, s.id, { peso_kg: e.target.value })
                            }
                            placeholder={
                              last?.sets[idx]?.peso_kg ? String(last.sets[idx].peso_kg) : '0'
                            }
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
                            onClick={() => toggleSetCompleted(ex, s)}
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
                            className="mx-auto flex h-8 w-6 items-center justify-center rounded-lg text-zinc-600 active:text-red-400"
                            aria-label="Rimuovi serie"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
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
            onChange={(e) => onUpdateDraft((d) => (d ? { ...d, note: e.target.value } : d))}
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

      {pickerOpen && (
        <ExercisePickerModal
          exercises={allExercises}
          onSelect={addExercise}
          onCreateCustom={onCreateCustomExercise}
          onDeleteCustom={onDeleteCustomExercise}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
