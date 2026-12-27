import { ChevronRight, Dumbbell, Play, Plus, RotateCcw, Users } from 'lucide-react';
import type { ActiveDraft, AppSettings, Workout, WorkoutTemplate } from '../types';
import { calcWorkoutStats, formatItalianDate, formatVolume } from '../lib/utils';
import { SyncBanner } from './SyncBanner';

interface HomeViewProps {
  settings: AppSettings;
  draft: ActiveDraft | null;
  templates: WorkoutTemplate[];
  workouts: Workout[];
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  onSyncNow: () => void;
  onStartEmpty: () => void;
  onStartTemplate: (tpl: WorkoutTemplate) => void;
  onResumeDraft: () => void;
  onOpenHistoryFriend: () => void;
  onOpenWorkout: (workout: Workout) => void;
  onOpenTemplates: () => void;
}

export function HomeView({
  settings,
  draft,
  templates,
  workouts,
  isOnline,
  isSyncing,
  pendingCount,
  onSyncNow,
  onStartEmpty,
  onStartTemplate,
  onResumeDraft,
  onOpenHistoryFriend,
  onOpenWorkout,
  onOpenTemplates,
}: HomeViewProps) {
  const me = settings.userName.trim().toLowerCase();
  const myWorkouts = workouts.filter((w) => !me || w.utente.trim().toLowerCase() === me);
  const friendWorkouts = workouts.filter((w) => me && w.utente.trim().toLowerCase() !== me);
  const lastFriend = friendWorkouts[0];
  const lastMine = myWorkouts[0];
  const configured = Boolean(settings.webAppUrl.trim() && settings.secretToken.trim());

  const draftSetCount = draft
    ? draft.exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.completed).length, 0)
    : 0;

  return (
    <div className="mx-auto w-full max-w-lg space-y-5 px-4 pt-safe pb-nav-safe">
      <header className="flex items-start justify-between gap-3 pt-1">
        <div>
          <p className="text-xs font-medium text-zinc-400">Ciao, {settings.userName || 'Atleta'}</p>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Pronto a spingere?</h1>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25">
          <Dumbbell className="h-5 w-5" />
        </div>
      </header>

      <SyncBanner
        isOnline={isOnline}
        isSyncing={isSyncing}
        pendingCount={pendingCount}
        configured={configured}
        onSyncNow={onSyncNow}
      />

      {draft && (
        <button
          type="button"
          onClick={onResumeDraft}
          className="flex w-full items-center justify-between gap-3 rounded-3xl border border-emerald-500/40 bg-emerald-500/12 p-4 text-left active:bg-emerald-500/20"
        >
          <div className="min-w-0">
            <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              <RotateCcw className="h-3.5 w-3.5" />
              Bozza in corso
            </div>
            <p className="truncate text-lg font-bold text-zinc-50">{draft.nome_workout}</p>
            <p className="text-xs text-emerald-200/80">
              {draft.exercises.length} esercizi · {draftSetCount} serie completate
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-2xl bg-emerald-500 px-3.5 py-2.5 text-sm font-bold text-zinc-950">
            Riprendi
            <ChevronRight className="h-4 w-4" />
          </span>
        </button>
      )}

      <section className="space-y-2.5">
        <button
          type="button"
          onClick={onStartEmpty}
          className="flex w-full items-center justify-center gap-2.5 rounded-3xl bg-emerald-500 py-4 text-base font-bold text-zinc-950 shadow-lg shadow-emerald-950/50 active:bg-emerald-400"
        >
          <Plus className="h-5 w-5" strokeWidth={2.6} />
          Inizia allenamento vuoto
        </button>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-200">Schede rapide</h2>
          <button
            type="button"
            onClick={onOpenTemplates}
            className="text-xs font-medium text-emerald-400 active:text-emerald-300"
          >
            Gestisci tutte
          </button>
        </div>

        {templates.length === 0 ? (
          <p className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 text-xs text-zinc-400">
            Nessuna scheda salvata. Creane una nella sezione Schede.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {templates.slice(0, 4).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onStartTemplate(tpl)}
                className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-900/80 p-3.5 text-left active:border-emerald-500/50 active:bg-zinc-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-100">{tpl.name}</p>
                  <p className="truncate text-xs text-zinc-400">
                    {tpl.exercises.length} esercizi
                    {tpl.description ? ` · ${tpl.description}` : ''}
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-emerald-400">
                  <Play className="h-4 w-4 fill-current" />
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
            I miei
          </p>
          <p className="mt-1 text-2xl font-bold text-zinc-100">{myWorkouts.length}</p>
          <p className="mt-1 truncate text-[11px] text-zinc-400">
            {lastMine ? `Ultimo: ${formatItalianDate(lastMine.data)}` : 'Nessuno ancora'}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenHistoryFriend}
          className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 text-left active:border-zinc-700"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Amico
            </p>
            <Users className="h-3.5 w-3.5 text-sky-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-zinc-100">{friendWorkouts.length}</p>
          <p className="mt-1 truncate text-[11px] text-zinc-400">
            {lastFriend
              ? `${lastFriend.utente}: ${formatItalianDate(lastFriend.data)}`
              : 'Tocca per aggiornare'}
          </p>
        </button>
      </section>

      {lastFriend && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-zinc-200">Ultima sessione del tuo amico</h2>
          <button
            type="button"
            onClick={() => onOpenWorkout(lastFriend)}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/5 p-3.5 text-left active:bg-sky-500/10"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 font-semibold text-sky-300">
                  {lastFriend.utente}
                </span>
                <span className="text-zinc-400">{formatItalianDate(lastFriend.data)}</span>
              </div>
              <p className="mt-1 truncate text-sm font-semibold text-zinc-100">
                {lastFriend.nome_workout}
              </p>
              <p className="text-xs text-zinc-400">
                {(() => {
                  const s = calcWorkoutStats(lastFriend);
                  return `${s.totalExercises} esercizi · ${s.totalSets} serie · ${formatVolume(s.totalVolumeKg)}`;
                })()}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
          </button>
        </section>
      )}
    </div>
  );
}
