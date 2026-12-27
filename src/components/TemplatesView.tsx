import { useState } from 'react';
import { Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { generateId } from '../lib/utils';
import type {
  EquipmentType,
  ExerciseCatalogItem,
  MuscleGroup,
  TemplateExercise,
  WorkoutTemplate,
} from '../types';
import { ExercisePickerModal } from './ExercisePickerModal';

interface TemplatesViewProps {
  templates: WorkoutTemplate[];
  allExercises: ExerciseCatalogItem[];
  onCreateCustomExercise: (
    name: string,
    group: MuscleGroup,
    equipment: EquipmentType,
  ) => ExerciseCatalogItem;
  onDeleteCustomExercise: (id: string) => void;
  onStartTemplate: (tpl: WorkoutTemplate) => void;
  onSaveTemplate: (tpl: WorkoutTemplate) => Promise<void>;
  onDeleteTemplate: (tplId: string) => Promise<void>;
}

export function TemplatesView({
  templates,
  allExercises,
  onCreateCustomExercise,
  onDeleteCustomExercise,
  onStartTemplate,
  onSaveTemplate,
  onDeleteTemplate,
}: TemplatesViewProps) {
  const [editing, setEditing] = useState<WorkoutTemplate | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const openNew = () => {
    const now = new Date().toISOString();
    setEditing({
      id: generateId(),
      name: '',
      description: '',
      exercises: [],
      createdAt: now,
      updatedAt: now,
    });
  };

  const addExerciseToEditing = (name: string) => {
    const clean = name.trim();
    if (!clean || !editing) return;
    const item: TemplateExercise = {
      id: generateId(),
      name: clean,
      defaultSets: 3,
      targetReps: '8-10',
    };
    setEditing({ ...editing, exercises: [...editing.exercises, item] });
    setPickerOpen(false);
  };

  const handleSave = async () => {
    if (!editing || !editing.name.trim()) return;
    await onSaveTemplate({
      ...editing,
      name: editing.name.trim(),
      description: editing.description?.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditing(null);
  };

  return (
    <div className="mx-auto w-full max-w-lg space-y-4 px-4 pt-safe pb-nav-safe">
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Schede</h1>
          <p className="text-xs text-zinc-400">
            Le tue schede locali (private su questo telefono)
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500 px-3.5 py-2.5 text-sm font-bold text-zinc-950 active:bg-emerald-400"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          Nuova
        </button>
      </header>

      <div className="space-y-3">
        {templates.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
            <p className="text-sm text-zinc-300">Nessuna scheda salvata</p>
            <p className="mt-1 text-xs text-zinc-500">
              Crea la tua prima scheda o salva un allenamento passato come scheda.
            </p>
          </div>
        ) : (
          templates.map((tpl) => (
            <div key={tpl.id} className="rounded-3xl border border-zinc-800 bg-zinc-900/75 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-zinc-100">{tpl.name}</h2>
                  {tpl.description && <p className="text-xs text-zinc-400">{tpl.description}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...tpl, exercises: [...tpl.exercises] })}
                    className="rounded-xl bg-zinc-800 p-2 text-zinc-300 active:bg-zinc-700"
                    aria-label="Modifica scheda"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteTemplate(tpl.id)}
                    className="rounded-xl bg-zinc-800 p-2 text-zinc-400 active:bg-red-500/20 active:text-red-400"
                    aria-label="Elimina scheda"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {tpl.exercises.map((ex) => (
                  <span
                    key={ex.id}
                    className="rounded-lg border border-zinc-800/80 bg-zinc-950/90 px-2.5 py-1 text-[11px] text-zinc-300"
                  >
                    {ex.name} · {ex.defaultSets}×{ex.targetReps}
                    {ex.restSec ? ` · ${ex.restSec}s` : ''}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onStartTemplate(tpl)}
                className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 py-2.5 text-sm font-bold text-emerald-300 ring-1 ring-emerald-500/30 active:bg-emerald-500 active:text-zinc-950"
              >
                <Play className="h-4 w-4 fill-current" />
                Avvia questa scheda
              </button>
            </div>
          ))
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/75 backdrop-blur-sm">
          <div className="mx-auto flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl border border-zinc-800 bg-zinc-900 pb-safe">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5">
              <h3 className="text-base font-bold text-zinc-100">
                {templates.some((t) => t.id === editing.id) ? 'Modifica scheda' : 'Nuova scheda'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl bg-zinc-800 p-2 text-zinc-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">
                  Nome scheda
                </label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="Es. Upper Body A"
                  className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">
                  Descrizione (opzionale)
                </label>
                <input
                  type="text"
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  placeholder="Es. Petto, dorso e spalle"
                  className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-400">Esercizi</label>
                {editing.exercises.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="space-y-2 rounded-2xl border border-zinc-800 bg-zinc-950 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-zinc-100">{ex.name}</p>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            exercises: editing.exercises.filter((item) => item.id !== ex.id),
                          })
                        }
                        className="rounded-lg p-1 text-zinc-500 active:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <label className="flex items-center gap-1">
                        Serie
                        <input
                          type="number"
                          min={1}
                          max={15}
                          value={ex.defaultSets}
                          onChange={(e) => {
                            const next = [...editing.exercises];
                            next[idx] = {
                              ...ex,
                              defaultSets: Math.max(1, Number(e.target.value) || 1),
                            };
                            setEditing({ ...editing, exercises: next });
                          }}
                          className="w-12 rounded-lg border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-center text-zinc-100"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        Reps
                        <input
                          type="text"
                          value={ex.targetReps}
                          onChange={(e) => {
                            const next = [...editing.exercises];
                            next[idx] = { ...ex, targetReps: e.target.value };
                            setEditing({ ...editing, exercises: next });
                          }}
                          className="w-16 rounded-lg border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-center text-zinc-100"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        Rec (s)
                        <input
                          type="number"
                          min={0}
                          max={600}
                          value={ex.restSec ?? ''}
                          placeholder="auto"
                          onChange={(e) => {
                            const val = e.target.value.trim();
                            const next = [...editing.exercises];
                            next[idx] = {
                              ...ex,
                              restSec: val ? Math.max(15, Number(val) || 90) : undefined,
                            };
                            setEditing({ ...editing, exercises: next });
                          }}
                          className="w-14 rounded-lg border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-center text-zinc-100 placeholder:text-zinc-600"
                        />
                      </label>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 py-2.5 text-sm font-bold text-emerald-300"
                >
                  <Plus className="h-4 w-4" />
                  Aggiungi esercizio dal catalogo
                </button>
              </div>
            </div>

            <div className="border-t border-zinc-800 p-4">
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!editing.name.trim()}
                className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-zinc-950 active:bg-emerald-400 disabled:opacity-40"
              >
                Salva scheda
              </button>
            </div>
          </div>
        </div>
      )}

      {pickerOpen && (
        <ExercisePickerModal
          exercises={allExercises}
          onSelect={addExerciseToEditing}
          onCreateCustom={onCreateCustomExercise}
          onDeleteCustom={onDeleteCustomExercise}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
