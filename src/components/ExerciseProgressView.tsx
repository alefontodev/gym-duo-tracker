import { useMemo, useState } from 'react';
import { Award, Search, TrendingUp } from 'lucide-react';
import { estimateOneRepMax, formatItalianDate, formatVolume } from '../lib/utils';
import type { AppSettings, Workout } from '../types';

type MetricMode = 'maxWeight' | 'oneRm' | 'volume';

interface ExerciseProgressViewProps {
  settings: AppSettings;
  workouts: Workout[];
}

interface SessionPoint {
  date: string;
  timestamp: string;
  workoutName: string;
  maxWeight: number;
  oneRm: number;
  volume: number;
  setsCount: number;
  bestSetLabel: string;
}

export function ExerciseProgressView({ settings, workouts }: ExerciseProgressViewProps) {
  const [search, setSearch] = useState('');
  const [selectedExercise, setSelectedExercise] = useState<string>('');
  const [metric, setMetric] = useState<MetricMode>('maxWeight');
  const [includeFriend, setIncludeFriend] = useState(false);

  const me = settings.userName.trim().toLowerCase();

  const relevantWorkouts = useMemo(() => {
    return workouts.filter((w) => {
      if (includeFriend || !me) return true;
      return w.utente.trim().toLowerCase() === me;
    });
  }, [workouts, includeFriend, me]);

  // Lista esercizi ordinati per frequenza (solo quelli con almeno 1 sessione)
  const exerciseStats = useMemo(() => {
    const counts = new Map<string, { displayName: string; count: number; lastDate: string }>();
    for (const w of relevantWorkouts) {
      for (const ex of w.exercises) {
        const key = ex.name.trim().toLowerCase();
        if (!key) continue;
        const curr = counts.get(key);
        if (!curr) {
          counts.set(key, { displayName: ex.name.trim(), count: 1, lastDate: w.data });
        } else {
          curr.count += 1;
          if (w.data > curr.lastDate) curr.lastDate = w.data;
        }
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName));
  }, [relevantWorkouts]);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return exerciseStats;
    return exerciseStats.filter((e) => e.displayName.toLowerCase().includes(q));
  }, [exerciseStats, search]);

  const activeName = selectedExercise && exerciseStats.some((e) => e.displayName === selectedExercise)
    ? selectedExercise
    : exerciseStats[0]?.displayName ?? '';

  const points: SessionPoint[] = useMemo(() => {
    if (!activeName) return [];
    const target = activeName.toLowerCase();
    const list: SessionPoint[] = [];

    for (const w of relevantWorkouts) {
      const ex = w.exercises.find((item) => item.name.trim().toLowerCase() === target);
      if (!ex || ex.sets.length === 0) continue;

      let maxWeight = 0;
      let best1Rm = 0;
      let volume = 0;
      let bestSetLabel = '';

      for (const s of ex.sets) {
        const kg = s.peso_kg || 0;
        const reps = s.ripetizioni || 0;
        // Escludiamo il riscaldamento dal calcolo PR / 1RM se ci sono serie allenanti
        const isWarmup = s.setType === 'warmup';
        volume += kg * reps;
        if (!isWarmup || maxWeight === 0) {
          if (kg > maxWeight || (kg === maxWeight && reps > 0)) {
            maxWeight = kg;
            bestSetLabel = `${kg} kg × ${reps}`;
          }
          const e1rm = estimateOneRepMax(kg, reps);
          if (e1rm > best1Rm) best1Rm = e1rm;
        }
      }

      list.push({
        date: w.data,
        timestamp: w.timestamp || w.data,
        workoutName: w.nome_workout,
        maxWeight,
        oneRm: best1Rm,
        volume: Math.round(volume),
        setsCount: ex.sets.length,
        bestSetLabel: bestSetLabel || `${maxWeight} kg`,
      });
    }

    return list.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }, [activeName, relevantWorkouts]);

  const prs = useMemo(() => {
    let bestWeight = 0;
    let best1Rm = 0;
    let bestVolume = 0;
    for (const p of points) {
      if (p.maxWeight > bestWeight) bestWeight = p.maxWeight;
      if (p.oneRm > best1Rm) best1Rm = p.oneRm;
      if (p.volume > bestVolume) bestVolume = p.volume;
    }
    return { bestWeight, best1Rm, bestVolume };
  }, [points]);

  const chartValues = points.map((p) =>
    metric === 'maxWeight' ? p.maxWeight : metric === 'oneRm' ? p.oneRm : p.volume,
  );

  return (
    <div className="mx-auto w-full max-w-lg space-y-4 px-4 pt-safe pb-nav-safe">
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Progressi</h1>
          <p className="text-xs text-zinc-400">Record personali (PR), 1RM stimato e trend</p>
        </div>
        <button
          type="button"
          onClick={() => setIncludeFriend((v) => !v)}
          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold ${
            includeFriend
              ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
              : 'border-zinc-800 bg-zinc-900 text-zinc-400'
          }`}
        >
          {includeFriend ? 'Tutti' : 'Solo miei'}
        </button>
      </header>

      {exerciseStats.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <TrendingUp className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
          <p className="text-sm font-medium text-zinc-300">Nessun dato disponibile ancora</p>
          <p className="mt-1 text-xs text-zinc-500">
            Completa almeno un allenamento o importa un CSV di Hevy dalle Impostazioni.
          </p>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca esercizio..."
              className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 py-2.5 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {filteredExercises.slice(0, 20).map((ex) => {
              const selected = ex.displayName === activeName;
              return (
                <button
                  key={ex.displayName}
                  type="button"
                  onClick={() => setSelectedExercise(ex.displayName)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                    selected
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'border border-zinc-800 bg-zinc-900 text-zinc-300 active:bg-zinc-800'
                  }`}
                >
                  {ex.displayName}
                  <span className={`ml-1.5 ${selected ? 'text-emerald-950/80' : 'text-zinc-500'}`}>
                    {ex.count}
                  </span>
                </button>
              );
            })}
          </div>

          {activeName && points.length > 0 && (
            <>
              {/* PR Cards */}
              <section className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-3">
                  <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-zinc-500">
                    <Award className="h-3 w-3 text-amber-400" />
                    Max kg
                  </div>
                  <p className="mt-1 font-mono text-lg font-bold text-zinc-100">
                    {prs.bestWeight} kg
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-3">
                  <div className="text-[10px] font-semibold uppercase text-zinc-500">
                    1RM stimato
                  </div>
                  <p className="mt-1 font-mono text-lg font-bold text-emerald-400">
                    {prs.best1Rm} kg
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-3">
                  <div className="text-[10px] font-semibold uppercase text-zinc-500">
                    Best volume
                  </div>
                  <p className="mt-1 font-mono text-lg font-bold text-zinc-100">
                    {formatVolume(prs.bestVolume)}
                  </p>
                </div>
              </section>

              {/* Selettore metrica + grafico SVG leggero */}
              <section className="rounded-3xl border border-zinc-800 bg-zinc-900/75 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="truncate text-sm font-bold text-zinc-100">{activeName}</h2>
                  <span className="shrink-0 text-[11px] text-zinc-500">
                    {points.length} {points.length === 1 ? 'sessione' : 'sessioni'}
                  </span>
                </div>

                <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-zinc-950 p-1">
                  {(
                    [
                      { id: 'maxWeight', label: 'Peso max' },
                      { id: 'oneRm', label: '1RM (Epley)' },
                      { id: 'volume', label: 'Volume' },
                    ] as Array<{ id: MetricMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMetric(m.id)}
                      className={`rounded-lg py-1.5 text-[11px] font-bold ${
                        metric === m.id ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-500'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <MiniLineChart
                  values={chartValues}
                  labels={points.map((p) => p.date.slice(5).split('-').reverse().join('/'))}
                  unit={metric === 'volume' ? 'kg' : 'kg'}
                />
              </section>

              {/* Ultime sessioni di questo esercizio */}
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Storico sessioni
                </h3>
                {[...points].reverse().slice(0, 15).map((p, i) => (
                  <div
                    key={`${p.timestamp}-${i}`}
                    className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-100">{formatItalianDate(p.date)}</p>
                      <p className="truncate text-[11px] text-zinc-500">
                        {p.workoutName} · {p.setsCount} serie
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="font-bold text-emerald-400">{p.bestSetLabel}</p>
                      <p className="text-[10px] text-zinc-500">
                        1RM {p.oneRm} kg · {formatVolume(p.volume)}
                      </p>
                    </div>
                  </div>
                ))}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

function MiniLineChart({
  values,
  labels,
  unit,
}: {
  values: number[];
  labels: string[];
  unit: string;
}) {
  const width = 320;
  const height = 148;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;

  if (values.length === 0) return null;

  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || Math.max(1, maxVal * 0.2);
  const yMin = Math.max(0, minVal - range * 0.15);
  const yMax = maxVal + range * 0.15;
  const ySpan = yMax - yMin || 1;

  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const coords = values.map((v, i) => {
    const x = values.length === 1 ? padL + plotW / 2 : padL + (i / (values.length - 1)) * plotW;
    const y = padT + plotH - ((v - yMin) / ySpan) * plotH;
    return { x, y, v, label: labels[i] };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
      {/* Griglia orizzontale leggera */}
      {[0, 0.5, 1].map((ratio) => {
        const y = padT + plotH - ratio * plotH;
        const val = Math.round(yMin + ratio * ySpan);
        return (
          <g key={ratio}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="#27272a"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <text
              x={padL - 6}
              y={y + 3}
              textAnchor="end"
              fill="#71717a"
              fontSize="9"
              fontFamily="monospace"
            >
              {val}
            </text>
          </g>
        );
      })}

      {areaPath && <path d={areaPath} fill="rgba(16, 185, 129, 0.12)" />}
      {coords.length > 1 && (
        <path
          d={linePath}
          fill="none"
          stroke="#10b981"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {coords.map((c, i) => (
        <g key={i}>
          <circle cx={c.x} cy={c.y} r="4" fill="#10b981" stroke="#09090b" strokeWidth="1.5" />
          {(i === 0 || i === coords.length - 1 || coords.length <= 6) && (
            <text
              x={c.x}
              y={height - 6}
              textAnchor="middle"
              fill="#71717a"
              fontSize="8.5"
              fontFamily="monospace"
            >
              {c.label}
            </text>
          )}
        </g>
      ))}

      {/* Etichetta ultimo valore */}
      {coords.length > 0 && (
        <text
          x={coords[coords.length - 1].x}
          y={Math.max(10, coords[coords.length - 1].y - 9)}
          textAnchor={coords[coords.length - 1].x > width - 60 ? 'end' : 'middle'}
          fill="#6ee7b7"
          fontSize="9.5"
          fontWeight="bold"
          fontFamily="monospace"
        >
          {coords[coords.length - 1].v} {unit}
        </text>
      )}
    </svg>
  );
}
