import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { ActiveWorkout } from './components/ActiveWorkout';
import { BottomNav } from './components/BottomNav';
import { ExerciseProgressView } from './components/ExerciseProgressView';
import { HistoryView, type HistoryScope } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { Onboarding } from './components/Onboarding';
import { RestTimerBar } from './components/RestTimerBar';
import { SettingsView } from './components/SettingsView';
import { TemplatesView } from './components/TemplatesView';
import { WorkoutDetail } from './components/WorkoutDetail';
import { useAppState } from './hooks/useAppState';
import { useRestTimer } from './hooks/useRestTimer';
import type { AppTab, Workout } from './types';

export function App() {
  const state = useAppState();
  const timer = useRestTimer({
    soundEnabled: state.settings.soundEnabled,
    vibrateEnabled: state.settings.vibrateEnabled,
  });

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [historyScope, setHistoryScope] = useState<HistoryScope>('mine');
  const [workoutScreenOpen, setWorkoutScreenOpen] = useState(false);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(null);

  const selectedWorkout: Workout | null = selectedWorkoutId
    ? state.workouts.find((w) => w.workout_id === selectedWorkoutId) ?? null
    : null;

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (workoutScreenOpen) {
        setWorkoutScreenOpen(false);
        return;
      }
      if (selectedWorkoutId) {
        setSelectedWorkoutId(null);
        return;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
        return;
      }
      if (!canGoBack) {
        void CapApp.exitApp();
      }
    });
    return () => {
      void handle.then((h) => h.remove());
    };
  }, [workoutScreenOpen, selectedWorkoutId, activeTab]);

  if (!state.isLoaded) {
    return (
      <div className="flex h-full items-center justify-center bg-zinc-950 text-zinc-400">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-zinc-700 border-t-emerald-400" />
      </div>
    );
  }

  if (!state.settings.onboardingCompleted) {
    return (
      <Onboarding
        initialSettings={state.settings}
        onComplete={async (patch) => {
          await state.updateSettings(patch);
          if (patch.webAppUrl && patch.secretToken) {
            void state.refreshFromRemote(true);
          }
        }}
      />
    );
  }

  const showActiveWorkout = Boolean(workoutScreenOpen && state.draft);

  return (
    <div className="min-h-full bg-zinc-950 text-zinc-100">
      {/* Toast notifiche leggere */}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] mx-auto flex max-w-md flex-col gap-2 px-4 pt-safe">
        {state.toasts.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => state.dismissToast(t.id)}
            className={`pointer-events-auto rounded-2xl border px-4 py-2.5 text-left text-xs font-medium shadow-xl backdrop-blur-md ${
              t.tone === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
                : t.tone === 'error'
                  ? 'border-red-500/40 bg-red-950/90 text-red-100'
                  : 'border-zinc-700 bg-zinc-900/95 text-zinc-100'
            }`}
          >
            {t.text}
          </button>
        ))}
      </div>

      {showActiveWorkout && state.draft ? (
        <>
          <ActiveWorkout
            draft={state.draft}
            allExercises={state.allExercises}
            defaultRestSec={state.settings.defaultRestSec}
            autoStartRestTimer={state.settings.autoStartRestTimer}
            vibrateEnabled={state.settings.vibrateEnabled}
            getLastSetsForExercise={state.getLastSetsForExercise}
            onCreateCustomExercise={state.addCustomExercise}
            onDeleteCustomExercise={state.deleteCustomExercise}
            onUpdateDraft={state.updateDraft}
            onStartRestTimer={timer.start}
            onFinish={async (d) => {
              const saved = await state.finishWorkout(d);
              timer.stop();
              setWorkoutScreenOpen(false);
              setSelectedWorkoutId(saved.workout_id);
              setActiveTab('history');
            }}
            onMinimize={() => setWorkoutScreenOpen(false)}
            onDiscard={() => {
              state.updateDraft(null);
              timer.stop();
              setWorkoutScreenOpen(false);
            }}
          />
          <RestTimerBar
            isRunning={timer.isRunning}
            remainingSec={timer.remainingSec}
            progress={timer.progress}
            finishedFlag={timer.finishedFlag}
            defaultRestSec={state.settings.defaultRestSec}
            onStart={timer.start}
            onAddSeconds={timer.addSeconds}
            onStop={timer.stop}
            onDismissFinished={timer.dismissFinished}
            aboveBottomNav={false}
          />
        </>
      ) : selectedWorkout ? (
        <WorkoutDetail
          workout={selectedWorkout}
          isMine={
            !state.settings.userName.trim() ||
            selectedWorkout.utente.trim().toLowerCase() ===
              state.settings.userName.trim().toLowerCase()
          }
          onBack={() => setSelectedWorkoutId(null)}
          onRetrySync={() => void state.syncPending(true)}
          onSaveAsTemplate={() => {
            void state.saveWorkoutAsTemplate(selectedWorkout).then(() => {
              setSelectedWorkoutId(null);
              setActiveTab('templates');
            });
          }}
          onDeleteLocal={() => {
            const id = selectedWorkout.workout_id;
            setSelectedWorkoutId(null);
            void state.removeLocalWorkout(id);
          }}
        />
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeView
              settings={state.settings}
              draft={state.draft}
              templates={state.templates}
              workouts={state.workouts}
              isOnline={state.isOnline}
              isSyncing={state.isSyncing}
              pendingCount={state.pendingCount}
              onSyncNow={() => void state.syncPending(true)}
              onStartEmpty={() => {
                state.startWorkout();
                setWorkoutScreenOpen(true);
              }}
              onStartTemplate={(tpl) => {
                state.startWorkout(tpl);
                setWorkoutScreenOpen(true);
              }}
              onResumeDraft={() => setWorkoutScreenOpen(true)}
              onOpenHistoryFriend={() => {
                setHistoryScope('friend');
                setActiveTab('history');
              }}
              onOpenWorkout={(w) => setSelectedWorkoutId(w.workout_id)}
              onOpenTemplates={() => setActiveTab('templates')}
            />
          )}

          {activeTab === 'templates' && (
            <TemplatesView
              templates={state.templates}
              allExercises={state.allExercises}
              onCreateCustomExercise={state.addCustomExercise}
              onDeleteCustomExercise={state.deleteCustomExercise}
              onStartTemplate={(tpl) => {
                state.startWorkout(tpl);
                setWorkoutScreenOpen(true);
              }}
              onSaveTemplate={state.saveTemplate}
              onDeleteTemplate={state.deleteTemplate}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              settings={state.settings}
              workouts={state.workouts}
              scope={historyScope}
              onScopeChange={setHistoryScope}
              isRefreshing={state.isRefreshing}
              isSyncing={state.isSyncing}
              pendingCount={state.pendingCount}
              onRefresh={() => void state.refreshFromRemote(false)}
              onSyncNow={() => void state.syncPending(true)}
              onSelectWorkout={(w) => setSelectedWorkoutId(w.workout_id)}
            />
          )}

          {activeTab === 'progress' && (
            <ExerciseProgressView settings={state.settings} workouts={state.workouts} />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={state.settings}
              workouts={state.workouts}
              onSaveSettings={async (patch) => {
                await state.updateSettings(patch);
              }}
              onImportWorkouts={state.importWorkouts}
              onToast={state.showToast}
            />
          )}

          {(timer.isRunning || timer.finishedFlag) && (
            <RestTimerBar
              isRunning={timer.isRunning}
              remainingSec={timer.remainingSec}
              progress={timer.progress}
              finishedFlag={timer.finishedFlag}
              defaultRestSec={state.settings.defaultRestSec}
              onStart={timer.start}
              onAddSeconds={timer.addSeconds}
              onStop={timer.stop}
              onDismissFinished={timer.dismissFinished}
              aboveBottomNav
            />
          )}

          <BottomNav
            activeTab={activeTab}
            onChange={setActiveTab}
            pendingCount={state.pendingCount}
          />
        </>
      )}
    </div>
  );
}

export default App;
