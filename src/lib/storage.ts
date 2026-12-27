import type {
  ActiveDraft,
  AppSettings,
  ExerciseCatalogItem,
  Workout,
  WorkoutTemplate,
} from '../types';
import { DEFAULT_TEMPLATES } from './templates';

const DB_NAME = 'gymduo-db';
const DB_VERSION = 1;
const STORE_WORKOUTS = 'workouts';
const STORE_TEMPLATES = 'templates';
const STORE_KV = 'kv';

const LS_KEYS = {
  settings: 'gymduo_settings_v1',
  draft: 'gymduo_draft_v1',
  workouts: 'gymduo_workouts_v1',
  templates: 'gymduo_templates_v1',
  customExercises: 'gymduo_custom_exercises_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  userName: '',
  webAppUrl: '',
  secretToken: '',
  defaultRestSec: 90,
  autoStartRestTimer: true,
  soundEnabled: true,
  vibrateEnabled: true,
  onboardingCompleted: false,
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDB(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_WORKOUTS)) {
          db.createObjectStore(STORE_WORKOUTS, { keyPath: 'workout_id' });
        }
        if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
          db.createObjectStore(STORE_TEMPLATES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function lsSet<T>(key: string, value: T | null): void {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Quota piena o storage non disponibile
  }
}

async function idbGetAll<T>(storeName: string): Promise<T[] | null> {
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(storeName: string, key: string): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbReplaceAll<T>(storeName: string, items: T[]): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

// --- Settings ---
export function loadSettingsSync(): AppSettings {
  return { ...DEFAULT_SETTINGS, ...lsGet<Partial<AppSettings>>(LS_KEYS.settings, {}) };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  lsSet(LS_KEYS.settings, settings);
  const db = await openDB();
  if (db) {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(settings, 'settings');
    } catch {
      // ignora
    }
  }
}

// --- Active Draft ---
export function loadDraftSync(): ActiveDraft | null {
  return lsGet<ActiveDraft | null>(LS_KEYS.draft, null);
}

export function saveDraftSync(draft: ActiveDraft | null): void {
  lsSet(LS_KEYS.draft, draft);
}

// --- Custom Exercises ---
export function loadCustomExercisesSync(): ExerciseCatalogItem[] {
  return lsGet<ExerciseCatalogItem[]>(LS_KEYS.customExercises, []);
}

export function saveCustomExercisesSync(items: ExerciseCatalogItem[]): void {
  lsSet(LS_KEYS.customExercises, items);
}

// --- Workouts ---
export async function loadWorkouts(): Promise<Workout[]> {
  const fromDb = await idbGetAll<Workout>(STORE_WORKOUTS);
  const list = fromDb !== null && fromDb.length > 0 ? fromDb : lsGet<Workout[]>(LS_KEYS.workouts, []);
  return list.sort((a, b) => (b.timestamp || b.data).localeCompare(a.timestamp || a.data));
}

export async function upsertWorkout(workout: Workout): Promise<void> {
  await idbPut(STORE_WORKOUTS, workout);
  const existing = lsGet<Workout[]>(LS_KEYS.workouts, []);
  const idx = existing.findIndex((w) => w.workout_id === workout.workout_id);
  if (idx >= 0) existing[idx] = workout;
  else existing.unshift(workout);
  lsSet(LS_KEYS.workouts, existing);
}

export async function saveAllWorkouts(workouts: Workout[]): Promise<void> {
  await idbReplaceAll(STORE_WORKOUTS, workouts);
  lsSet(LS_KEYS.workouts, workouts);
}

export async function deleteWorkoutById(workoutId: string): Promise<void> {
  await idbDelete(STORE_WORKOUTS, workoutId);
  const existing = lsGet<Workout[]>(LS_KEYS.workouts, []).filter((w) => w.workout_id !== workoutId);
  lsSet(LS_KEYS.workouts, existing);
}

// --- Templates ---
export async function loadTemplates(): Promise<WorkoutTemplate[]> {
  const fromDb = await idbGetAll<WorkoutTemplate>(STORE_TEMPLATES);
  if (fromDb !== null && fromDb.length > 0) return fromDb;
  const fromLs = lsGet<WorkoutTemplate[]>(LS_KEYS.templates, []);
  if (fromLs.length > 0) return fromLs;

  await saveAllTemplates(DEFAULT_TEMPLATES);
  return DEFAULT_TEMPLATES;
}

export async function saveAllTemplates(templates: WorkoutTemplate[]): Promise<void> {
  await idbReplaceAll(STORE_TEMPLATES, templates);
  lsSet(LS_KEYS.templates, templates);
}
