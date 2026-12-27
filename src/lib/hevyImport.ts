import { generateId, getTodayISODate, parseNumberInput } from './utils';
import type { SetType, Workout, WorkoutExerciseRemote, WorkoutSetRemote } from '../types';

/**
 * Parser CSV conforme RFC-4180 (gestisce campi tra virgolette con virgole e a capo).
 */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const normalized = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function mapHevySetType(raw: string): SetType {
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith('warm')) return 'warmup';
  if (lower.startsWith('drop')) return 'drop';
  if (lower.startsWith('fail')) return 'failure';
  return 'normal';
}

function parseHevyDate(raw: string): { iso: string; date: string } {
  const clean = raw.trim();
  if (!clean) {
    return { iso: new Date().toISOString(), date: getTodayISODate() };
  }

  const parsed = new Date(clean);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return { iso: parsed.toISOString(), date: `${y}-${m}-${d}` };
  }

  // Fallback per formati tipo "2025-03-10 18:30"
  const m = clean.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    return { iso: `${m[1]}-${m[2]}-${m[3]}T12:00:00.000Z`, date: `${m[1]}-${m[2]}-${m[3]}` };
  }

  return { iso: new Date().toISOString(), date: getTodayISODate() };
}

export interface HevyImportResult {
  workouts: Workout[];
  skippedRows: number;
  message: string;
}

/**
 * Converte un CSV esportato da Hevy nella struttura Workout di GymDuo.
 */
export function parseHevyCsv(
  csvText: string,
  userName: string,
  markAsPending: boolean,
): HevyImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return { workouts: [], skippedRows: 0, message: 'File CSV vuoto o non valido.' };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (names: string[]) => {
    for (const name of names) {
      const i = headers.indexOf(name);
      if (i >= 0) return i;
    }
    return -1;
  };

  const iTitle = idx(['title', 'workout_title', 'nome_workout']);
  const iStart = idx(['start_time', 'date', 'started_at']);
  const iEnd = idx(['end_time', 'finished_at']);
  const iDesc = idx(['description', 'workout_notes', 'note']);
  const iExercise = idx(['exercise_title', 'exercise_name', 'exercise']);
  const iExNotes = idx(['exercise_notes', 'notes']);
  const iSetType = idx(['set_type', 'type']);
  const iWeightKg = idx(['weight_kg', 'weight']);
  const iWeightLbs = idx(['weight_lbs']);
  const iReps = idx(['reps', 'ripetizioni']);

  if (iExercise < 0) {
    return {
      workouts: [],
      skippedRows: rows.length - 1,
      message: 'Colonna "exercise_title" non trovata: verifica che sia un CSV esportato da Hevy.',
    };
  }

  const workoutMap = new Map<
    string,
    {
      workout: Workout;
      exMap: Map<string, WorkoutExerciseRemote>;
    }
  >();

  let skippedRows = 0;

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const exName = (cols[iExercise] || '').trim();
    if (!exName) {
      skippedRows += 1;
      continue;
    }

    const title = (iTitle >= 0 ? cols[iTitle] : '')?.trim() || 'Allenamento Hevy';
    const startRaw = (iStart >= 0 ? cols[iStart] : '') || '';
    const endRaw = (iEnd >= 0 ? cols[iEnd] : '') || '';
    const desc = (iDesc >= 0 ? cols[iDesc] : '')?.trim() || '';
    const exNote = (iExNotes >= 0 ? cols[iExNotes] : '')?.trim() || '';
    const setType = iSetType >= 0 ? mapHevySetType(cols[iSetType] || '') : 'normal';

    let weightKg = 0;
    if (iWeightKg >= 0 && cols[iWeightKg]?.trim()) {
      weightKg = parseNumberInput(cols[iWeightKg]);
    } else if (iWeightLbs >= 0 && cols[iWeightLbs]?.trim()) {
      weightKg = Math.round(parseNumberInput(cols[iWeightLbs]) * 0.45359237 * 2) / 2;
    }

    const reps = Math.round(iReps >= 0 ? parseNumberInput(cols[iReps] || '') : 0);

    const key = `${startRaw}||${title}`;
    let entry = workoutMap.get(key);
    if (!entry) {
      const { iso, date } = parseHevyDate(startRaw);
      let durationSec: number | undefined;
      if (startRaw && endRaw) {
        const sMs = new Date(startRaw).getTime();
        const eMs = new Date(endRaw).getTime();
        if (Number.isFinite(sMs) && Number.isFinite(eMs) && eMs > sMs) {
          durationSec = Math.round((eMs - sMs) / 1000);
        }
      }

      const workout: Workout = {
        workout_id: generateId(),
        timestamp: iso,
        data: date,
        utente: userName.trim() || 'Io',
        nome_workout: title,
        note: desc,
        exercises: [],
        durationSec,
        syncStatus: markAsPending ? 'pending' : 'synced',
        source: 'local',
      };
      entry = { workout, exMap: new Map() };
      workoutMap.set(key, entry);
    }

    let exObj = entry.exMap.get(exName);
    if (!exObj) {
      exObj = { name: exName, note: exNote || undefined, sets: [] };
      entry.exMap.set(exName, exObj);
      entry.workout.exercises.push(exObj);
    } else if (!exObj.note && exNote) {
      exObj.note = exNote;
    }

    const setObj: WorkoutSetRemote = {
      serie_num: exObj.sets.length + 1,
      peso_kg: weightKg,
      ripetizioni: reps,
      setType,
    };
    exObj.sets.push(setObj);
  }

  const workouts = Array.from(workoutMap.values())
    .map((e) => e.workout)
    .sort((a, b) => (b.timestamp || b.data).localeCompare(a.timestamp || a.data));

  return {
    workouts,
    skippedRows,
    message:
      workouts.length > 0
        ? `Importati ${workouts.length} allenamenti da Hevy!`
        : 'Nessun allenamento valido trovato nel CSV.',
  };
}
