import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { EQUIPMENT_TYPES, MUSCLE_GROUPS } from '../lib/exercises';
import type { EquipmentType, ExerciseCatalogItem, MuscleGroup } from '../types';

interface ExercisePickerModalProps {
  exercises: ExerciseCatalogItem[];
  onSelect: (name: string) => void;
  onCreateCustom: (name: string, group: MuscleGroup, equipment: EquipmentType) => ExerciseCatalogItem;
  onDeleteCustom?: (id: string) => void;
  onClose: () => void;
}

export function ExercisePickerModal({
  exercises,
  onSelect,
  onCreateCustom,
  onDeleteCustom,
  onClose,
}: ExercisePickerModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | 'Tutti'>('Tutti');
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentType | 'Tutti'>('Tutti');
  const [showCreate, setShowCreate] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customGroup, setCustomGroup] = useState<MuscleGroup>('Petto');
  const [customEquipment, setCustomEquipment] = useState<EquipmentType>('Manubri');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedGroup !== 'Tutti' && ex.group !== selectedGroup) return false;
      if (selectedEquipment !== 'Tutti' && ex.equipment !== selectedEquipment) return false;
      if (
        q &&
        !ex.name.toLowerCase().includes(q) &&
        !ex.group.toLowerCase().includes(q) &&
        !ex.equipment.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [exercises, searchQuery, selectedGroup, selectedEquipment]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = (customName || searchQuery).trim();
    if (!clean) return;
    const created = onCreateCustom(clean, customGroup, customEquipment);
    onSelect(created.name);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-sm">
      <div className="mx-auto flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl border border-zinc-800 bg-zinc-900 pb-safe">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5">
          <h3 className="text-base font-bold text-zinc-100">
            {showCreate ? 'Nuovo esercizio personalizzato' : 'Scegli esercizio'}
          </h3>
          <div className="flex items-center gap-2">
            {!showCreate && (
              <button
                type="button"
                onClick={() => {
                  setCustomName(searchQuery.trim());
                  setShowCreate(true);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Crea
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-zinc-800 p-2 text-zinc-300"
              aria-label="Chiudi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showCreate ? (
          <form onSubmit={handleCreate} className="space-y-4 p-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Nome esercizio
              </label>
              <input
                type="text"
                autoFocus
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Es. Hammer strength incline"
                className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
                Gruppo muscolare
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MUSCLE_GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setCustomGroup(g)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      customGroup === g
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'bg-zinc-950 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-400">Attrezzo</label>
              <div className="flex flex-wrap gap-1.5">
                {EQUIPMENT_TYPES.map((eq) => (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setCustomEquipment(eq)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      customEquipment === eq
                        ? 'bg-sky-500 text-zinc-950'
                        : 'bg-zinc-950 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    {eq}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex-1 rounded-2xl bg-zinc-800 py-3 text-sm font-semibold text-zinc-200"
              >
                Indietro
              </button>
              <button
                type="submit"
                disabled={!customName.trim()}
                className="flex-1 rounded-2xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 disabled:opacity-40"
              >
                Salva e aggiungi
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="space-y-2.5 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca esercizio, muscolo o attrezzo..."
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {/* Filtro gruppo muscolare */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {(['Tutti', ...MUSCLE_GROUPS] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGroup(g)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      selectedGroup === g
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>

              {/* Filtro attrezzo */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {(['Tutti', ...EQUIPMENT_TYPES] as const).map((eq) => (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setSelectedEquipment(eq)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                      selectedEquipment === eq
                        ? 'bg-sky-500/25 text-sky-300 ring-1 ring-sky-500/40'
                        : 'bg-zinc-950/60 text-zinc-500 border border-zinc-800/70'
                    }`}
                  >
                    {eq}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-4">
              {filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/50 p-6 text-center">
                  <p className="text-xs text-zinc-400">Nessun esercizio trovato con questi filtri.</p>
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomName(searchQuery.trim());
                        setShowCreate(true);
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-zinc-950"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Crea “{searchQuery.trim()}”
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filtered.map((s) => (
                    <div
                      key={s.id || s.name}
                      className="flex items-center gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-950/70 pr-2"
                    >
                      <button
                        type="button"
                        onClick={() => onSelect(s.name)}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 px-4 py-3 text-left active:bg-zinc-800 rounded-2xl"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-zinc-100">
                            {s.name}
                            {s.isCustom && (
                              <span className="ml-1.5 rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                                Mio
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {s.group} · {s.equipment}
                          </p>
                        </div>
                      </button>
                      {s.isCustom && s.id && onDeleteCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustom(s.id!)}
                          className="rounded-lg p-1.5 text-zinc-600 active:text-red-400"
                          aria-label={`Elimina ${s.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
