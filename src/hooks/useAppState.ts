import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import {
  fetchWorkoutsFromSheet,
  pushWorkoutToSheet,
} from '../lib/api';
import {
  deleteWorkoutById,
  loadDraftSync,
  loadSettingsSync,
  loadTemplates,
  loadWorkouts,
  saveAllTemplates,
  saveAllWorkouts,
  saveDraftSync,
  saveSettings,
  upsertWorkout,
} from '../lib/storage';
import { generateId, getTodayISODate, parseNumberInput } from '../lib/utils';
import type {
  ActiveDraft,
  AppSettings,
  ExerciseItem,
  Workout,
  WorkoutExerciseRemote,
  WorkoutTemplate,
} from '../types';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

function mergeWorkouts(local: Workout[], remote: Workout[]): Workout[] {
  const byId = new Map<string, Workout>();

  // Manteniamo prima gli allenamenti locali (così eventuali pending/error non vengono sovrascritti!)
  for (const w of local) {
    byId.set(w.workout_id, w);
  }

  for (const rw of remote) {
    const existing = byId.get(rw.workout_id);
    if (!existing) {
      byId.set(rw.workout_id, rw);
    } else if (existing.syncStatus === 'pending' || existing.syncStatus === 'error') {
      // Se è già presente sul server lo consideriamo sincronizzato
      byId.set(rw.workout_id, {
        ...existing,
        syncStatus: 'synced',
        lastSyncError: undefined,
      });
    } else {
      byId.set(rw.workout_id, {
        ...rw,
        durationSec: existing.durationSec,
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) =>
    (b.timestamp || b.data).localeCompare(a.timestamp || a.data),
  );
}

export function useAppState() {
  const [settings, setSettingsState] = useState<AppSettings>(() => loadSettingsSync());
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [draft, setDraftState] = useState<ActiveDraft | null>(() => loadDraftSync());
  const [isLoaded, setIsLoaded] = useState(false);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const workoutsRef = useRef(workouts);
  workoutsRef.current = workouts;
  const isSyncingRef = useRef(false);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = generateId();
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Caricamento iniziale da IndexedDB / localStorage
  useEffect(() => {
    let active = true;
    Promise.all([loadWorkouts(), loadTemplates()]).then(([loadedWorkouts, loadedTemplates]) => {
      if (!active) return;
      setWorkouts(loadedWorkouts);
      setTemplates(loadedTemplates);
      setIsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Monitoraggio stato rete (web + Capacitor Network)
  const syncPendingRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncPendingRef.current();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    let removeListener: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      Network.getStatus()
        .then((status) => setIsOnline(status.connected))
        .catch(() => {});
      Network.addListener('networkStatusChange', (status) => {
        setIsOnline(status.connected);
        if (status.connected) {
          void syncPendingRef.current();
        }
      })
        .then((handle) => {
          removeListener = () => {
            void handle.remove();
          };
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      removeListener?.();
    };
  }, []);

  // Autosalvataggio istantaneo della bozza in corso
  const updateDraft = useCallback((updater: ActiveDraft | null | ((prev: ActiveDraft | null) => ActiveDraft | null)) => {
    setDraftState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const stamped = next ? { ...next, updatedAt: new Date().toISOString() } : null;
      saveDraftSync(stamped);
      return stamped;
    });
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const next = { ...settingsRef.current, ...patch };
    setSettingsState(next);
    await saveSettings(next);
    return next;
  }, []);

  // Sincronizzazione coda pending -> Google Sheets
  const syncPending = useCallback(
    async (manual = false) => {
      if (isSyncingRef.current) return;
      const currentSettings = settingsRef.current;
      const pending = workoutsRef.current.filter(
        (w) => w.syncStatus === 'pending' || w.syncStatus === 'error',
      );

      if (pending.length === 0) {
        if (manual) showToast('Tutto già sincronizzato con il foglio.', 'info');
        return;
      }

      if (!currentSettings.webAppUrl.trim() || !currentSettings.secretToken.trim()) {
        if (manual) {
          showToast('Configura URL Web App e token nelle Impostazioni.', 'error');
        }
        return;
      }

      if (!navigator.onLine) {
        if (manual) {
          showToast('Nessuna connessione: riprova quando torna la rete.', 'error');
        }
        return;
      }

      isSyncingRef.current = true;
      setIsSyncing(true);

      let syncedCount = 0;
      let failedCount = 0;
      const updatedMap = new Map<string, Workout>();

      try {
        // Invio sequenziale per non saturare Apps Script lock
        for (const w of pending) {
          const res = await pushWorkoutToSheet(
            currentSettings.webAppUrl,
            currentSettings.secretToken,
            w,
          );
          if (res.ok) {
            syncedCount += 1;
            const nextW: Workout = { ...w, syncStatus: 'synced', lastSyncError: undefined };
            updatedMap.set(w.workout_id, nextW);
            await upsertWorkout(nextW);
          } else {
            failedCount += 1;
            const nextW: Workout = { ...w, syncStatus: 'error', lastSyncError: res.message };
            updatedMap.set(w.workout_id, nextW);
            await upsertWorkout(nextW);
          }
        }

        setWorkouts((prev) =>
          prev.map((item) => updatedMap.get(item.workout_id) ?? item),
        );

        if (manual || syncedCount > 0) {
          if (failedCount === 0 && syncedCount > 0) {
            showToast(
              syncedCount === 1
                ? '1 allenamento sincronizzato sul foglio!'
                : `${syncedCount} allenamenti sincronizzati sul foglio!`,
              'success',
            );
          } else if (failedCount > 0) {
            showToast(
              `${syncedCount} inviati, ${failedCount} in coda (controlla connessione/token).`,
              'error',
            );
          }
        }
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [showToast],
  );

  syncPendingRef.current = syncPending;

  // Download allenamenti aggiornati (miei + del mio amico) dal foglio comune
  const refreshFromRemote = useCallback(
    async (silent = false) => {
      const currentSettings = settingsRef.current;
      if (!currentSettings.webAppUrl.trim() || !currentSettings.secretToken.trim()) {
        if (!silent) showToast('Inserisci prima URL Web App e token nelle Impostazioni.', 'error');
        return;
      }
      if (!navigator.onLine) {
        if (!silent) showToast('Sei offline: visualizzi lo storico salvato in locale.', 'info');
        return;
      }

      setIsRefreshing(true);
      try {
        // Proviamo prima a svuotare la coda locale in sospeso
        if (workoutsRef.current.some((w) => w.syncStatus !== 'synced')) {
          await syncPending(false);
        }

        const res = await fetchWorkoutsFromSheet(
          currentSettings.webAppUrl,
          currentSettings.secretToken,
        );

        if (!res.ok) {
          if (!silent) showToast(res.message, 'error');
          return;
        }

        const merged = mergeWorkouts(workoutsRef.current, res.workouts);
        setWorkouts(merged);
        await saveAllWorkouts(merged);
        await updateSettings({ lastRemoteFetchAt: res.updatedAt ?? new Date().toISOString() });

        if (!silent) {
          showToast(res.message, 'success');
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [showToast, syncPending, updateSettings],
  );

  // Avvio nuovo allenamento vuoto o da template
  const startWorkout = useCallback(
    (template?: WorkoutTemplate) => {
      const now = new Date().toISOString();
      const exercises: ExerciseItem[] = template
        ? template.exercises.map((ex) => ({
            id: generateId(),
            name: ex.name,
            sets: Array.from({ length: Math.max(1, ex.defaultSets) }).map((_, idx) => ({
              id: generateId(),
              serie_num: idx + 1,
              peso_kg: ex.defaultWeight ?? '',
              ripetizioni: ex.targetReps.match(/^\d+$/) ? ex.targetReps : '',
              completed: false,
            })),
          }))
        : [];

      const newDraft: ActiveDraft = {
        workout_id: generateId(),
        nome_workout: template ? template.name : 'Allenamento libero',
        startedAt: now,
        note: '',
        exercises,
        templateId: template?.id,
        updatedAt: now,
      };
      updateDraft(newDraft);
    },
    [updateDraft],
  );

  // Salvataggio allenamento completato (local-first -> pending -> POST)
  const finishWorkout = useCallback(
    async (draftToSave: ActiveDraft): Promise<Workout> => {
      const completedExercises: WorkoutExerciseRemote[] = [];

      for (const ex of draftToSave.exercises) {
        const cleanName = ex.name.trim();
        if (!cleanName) continue;

        // Salviamo le serie spuntate come completate; se l'utente non ha spuntato nulla
        // ma ha comunque inserito peso o ripetizioni, le salviamo lo stesso per non perdere dati.
        const explicitlyCompleted = ex.sets.filter((s) => s.completed);
        const candidates =
          explicitlyCompleted.length > 0
            ? explicitlyCompleted
            : ex.sets.filter((s) => s.peso_kg.trim() !== '' || s.ripetizioni.trim() !== '');

        if (candidates.length === 0) continue;

        completedExercises.push({
          name: cleanName,
          sets: candidates.map((s, idx) => ({
            serie_num: idx + 1,
            peso_kg: parseNumberInput(s.peso_kg),
            ripetizioni: Math.round(parseNumberInput(s.ripetizioni)),
            note: s.note?.trim() || '',
          })),
        });
      }

      const now = new Date();
      const startedMs = new Date(draftToSave.startedAt).getTime();
      const durationSec = Number.isFinite(startedMs)
        ? Math.max(1, Math.round((now.getTime() - startedMs) / 1000))
        : undefined;

      const workout: Workout = {
        workout_id: draftToSave.workout_id,
        timestamp: now.toISOString(),
        data: getTodayISODate(),
        utente: settingsRef.current.userName.trim() || 'Io',
        nome_workout: draftToSave.nome_workout.trim() || 'Allenamento',
        note: draftToSave.note.trim(),
        exercises: completedExercises,
        durationSec,
        syncStatus: 'pending',
        source: 'local',
      };

      // 1. Salva subito in locale (approccio local-first)
      await upsertWorkout(workout);
      setWorkouts((prev) => [workout, ...prev.filter((w) => w.workout_id !== workout.workout_id)]);
      updateDraft(null);

      // 2. Prova subito la sincronizzazione HTTP POST
      const cs = settingsRef.current;
      if (navigator.onLine && cs.webAppUrl.trim() && cs.secretToken.trim()) {
        const res = await pushWorkoutToSheet(cs.webAppUrl, cs.secretToken, workout);
        if (res.ok) {
          const syncedW: Workout = { ...workout, syncStatus: 'synced', lastSyncError: undefined };
          await upsertWorkout(syncedW);
          setWorkouts((prev) =>
            prev.map((w) => (w.workout_id === syncedW.workout_id ? syncedW : w)),
          );
          showToast('Allenamento salvato e inviato al foglio!', 'success');
          return syncedW;
        }
        const errW: Workout = { ...workout, syncStatus: 'error', lastSyncError: res.message };
        await upsertWorkout(errW);
        setWorkouts((prev) => prev.map((w) => (w.workout_id === errW.workout_id ? errW : w)));
        showToast('Salvato in locale! Verrà sincronizzato appena torna la rete.', 'info');
        return errW;
      }

      showToast('Salvato in locale (in coda per la sincronizzazione).', 'info');
      return workout;
    },
    [showToast, updateDraft],
  );

  // Elimina solo la copia locale (utile per test o bozze sbagliate)
  const removeLocalWorkout = useCallback(
    async (workoutId: string) => {
      await deleteWorkoutById(workoutId);
      setWorkouts((prev) => prev.filter((w) => w.workout_id !== workoutId));
      showToast('Allenamento rimosso dalla memoria locale.', 'info');
    },
    [showToast],
  );

  // Gestione schede / template
  const saveTemplate = useCallback(
    async (template: WorkoutTemplate) => {
      setTemplates((prev) => {
        const exists = prev.some((t) => t.id === template.id);
        const next = exists
          ? prev.map((t) => (t.id === template.id ? template : t))
          : [template, ...prev];
        void saveAllTemplates(next);
        return next;
      });
      showToast('Scheda salvata in locale.', 'success');
    },
    [showToast],
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
      setTemplates((prev) => {
        const next = prev.filter((t) => t.id !== templateId);
        void saveAllTemplates(next);
        return next;
      });
      showToast('Scheda eliminata.', 'info');
    },
    [showToast],
  );

  const pendingCount = useMemo(
    () => workouts.filter((w) => w.syncStatus === 'pending' || w.syncStatus === 'error').length,
    [workouts],
  );

  // Trova l'ultimo peso registrato dall'utente per un esercizio (molto comodo in palestra!)
  const getLastSetsForExercise = useCallback(
    (exerciseName: string) => {
      const target = exerciseName.trim().toLowerCase();
      const me = settingsRef.current.userName.trim().toLowerCase();
      if (!target) return null;
      for (const w of workoutsRef.current) {
        if (me && w.utente.trim().toLowerCase() !== me) continue;
        const found = w.exercises.find((e) => e.name.trim().toLowerCase() === target);
        if (found && found.sets.length > 0) {
          return { date: w.data, sets: found.sets };
        }
      }
      return null;
    },
    [],
  );

  return {
    isLoaded,
    settings,
    updateSettings,
    workouts,
    templates,
    saveTemplate,
    deleteTemplate,
    draft,
    updateDraft,
    startWorkout,
    finishWorkout,
    removeLocalWorkout,
    isOnline,
    isSyncing,
    isRefreshing,
    pendingCount,
    syncPending,
    refreshFromRemote,
    getLastSetsForExercise,
    toasts,
    showToast,
    dismissToast,
  };
}
