import type { Workout } from '../types';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback RFC4122-like per WebView/contesti senza randomUUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getTodayISODate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseNumberInput(value: string | number): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const cleaned = value.replace(',', '.').trim();
  if (!cleaned) return 0;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatItalianDate(dateStr: string): string {
  if (!dateStr) return '';
  const today = getTodayISODate();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

  if (dateStr === today) return 'Oggi';
  if (dateStr === yesterday) return 'Ieri';

  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatTimeFromISO(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds < 60) {
    return seconds ? `${seconds}s` : '—';
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

export function calcWorkoutStats(workout: Workout): {
  totalExercises: number;
  totalSets: number;
  totalReps: number;
  totalVolumeKg: number;
} {
  let totalSets = 0;
  let totalReps = 0;
  let totalVolumeKg = 0;

  for (const ex of workout.exercises) {
    for (const s of ex.sets) {
      totalSets += 1;
      totalReps += s.ripetizioni || 0;
      totalVolumeKg += (s.peso_kg || 0) * (s.ripetizioni || 0);
    }
  }

  return {
    totalExercises: workout.exercises.length,
    totalSets,
    totalReps,
    totalVolumeKg: Math.round(totalVolumeKg),
  };
}

export function formatVolume(volumeKg: number): string {
  if (volumeKg >= 1000) {
    return `${(volumeKg / 1000).toFixed(1).replace('.', ',')} t`;
  }
  return `${Math.round(volumeKg)} kg`;
}

/** Stima 1RM con formula di Epley (affidabile fino a ~12 ripetizioni). */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (!weightKg || weightKg <= 0 || !reps || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  const clampedReps = Math.min(reps, 30);
  return Math.round(weightKg * (1 + clampedReps / 30) * 10) / 10;
}

