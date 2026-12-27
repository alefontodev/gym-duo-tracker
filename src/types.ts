export type SyncStatus = 'pending' | 'synced' | 'error';

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

export type MuscleGroup =
  | 'Petto'
  | 'Schiena'
  | 'Gambe'
  | 'Spalle'
  | 'Braccia'
  | 'Core'
  | 'Cardio';

export type EquipmentType =
  | 'Bilanciere'
  | 'Manubri'
  | 'Macchina'
  | 'Cavi'
  | 'Corpo libero'
  | 'Altro';

export interface ExerciseCatalogItem {
  id?: string;
  name: string;
  group: MuscleGroup;
  equipment: EquipmentType;
  isCustom?: boolean;
}

export interface SetItem {
  id: string;
  serie_num: number;
  peso_kg: string; // Tenuto come stringa durante editing per digitazione fluida (es. "12.5")
  ripetizioni: string;
  completed: boolean;
  setType?: SetType;
  note?: string;
}

export interface ExerciseItem {
  id: string;
  name: string;
  sets: SetItem[];
  note?: string;
  restSec?: number; // Recupero personalizzato per questo esercizio (opzionale)
}

export interface WorkoutSetRemote {
  serie_num: number;
  peso_kg: number;
  ripetizioni: number;
  setType?: SetType;
  note?: string;
}

export interface WorkoutExerciseRemote {
  name: string;
  note?: string;
  sets: WorkoutSetRemote[];
}

export interface Workout {
  workout_id: string;
  timestamp: string; // ISO string
  data: string; // YYYY-MM-DD
  utente: string;
  nome_workout: string;
  note: string;
  exercises: WorkoutExerciseRemote[];
  durationSec?: number;
  syncStatus: SyncStatus;
  lastSyncError?: string;
  source: 'local' | 'remote';
}

export interface ActiveDraft {
  workout_id: string;
  nome_workout: string;
  startedAt: string; // ISO
  note: string;
  exercises: ExerciseItem[];
  templateId?: string;
  updatedAt: string;
}

export interface TemplateExercise {
  id: string;
  name: string;
  defaultSets: number;
  targetReps: string;
  defaultWeight?: string;
  restSec?: number;
  note?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  description?: string;
  exercises: TemplateExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  userName: string;
  webAppUrl: string;
  secretToken: string;
  defaultRestSec: number;
  autoStartRestTimer: boolean;
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  onboardingCompleted: boolean;
  lastRemoteFetchAt?: string;
}

export type AppTab = 'home' | 'history' | 'progress' | 'templates' | 'settings';
