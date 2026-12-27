import type { SetType, Workout, WorkoutExerciseRemote, WorkoutSetRemote } from '../types';

export interface ApiPingResult {
  ok: boolean;
  message: string;
  normalizedUrl?: string;
  totalRows?: number;
}

export interface ApiPushResult {
  ok: boolean;
  status?: 'created' | 'duplicate';
  message: string;
  insertedRows?: number;
}

export interface ApiFetchResult {
  ok: boolean;
  workouts: Workout[];
  message: string;
  updatedAt?: string;
}

interface RemoteWorkoutPayload {
  workout_id: string;
  timestamp: string;
  data: string;
  utente: string;
  nome_workout: string;
  note?: string;
  exercises?: WorkoutExerciseRemote[];
}

/**
 * Pulisce l'URL da spazi, caratteri invisibili (zero-width, NBSP, a capo),
 * virgolette accidentali o testo extra copiato da Android/iOS.
 */
export function normalizeUrl(raw: string): string {
  if (!raw) return '';
  let cleaned = raw
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF\u00A0\r\n\t]/g, '')
    .trim();

  // Rimuove eventuali virgolette attorno
  cleaned = cleaned.replace(/^["'`]+|["'`]+$/g, '').trim();

  // Se il testo contiene un URL https://... in mezzo ad altre parole, lo estrae
  const urlMatch = cleaned.match(/https?:\/\/[^\s"'<>]+/i);
  if (urlMatch) {
    cleaned = urlMatch[0];
  } else if (/^script\.google\.com\//i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }

  // Rimuove spazi residui interni accidentali
  cleaned = cleaned.replace(/\s+/g, '');

  return cleaned;
}

function validateAppsScriptUrl(raw: string): { ok: boolean; url: string; reason?: string } {
  const url = normalizeUrl(raw);
  if (!url) {
    return { ok: false, url, reason: 'Incolla l’URL completo della Web App (es. https://script.google.com/macros/s/.../exec).' };
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {
      ok: false,
      url,
      reason: `Formato URL non riconosciuto (ricevuti ${url.length} caratteri: "${url.slice(0, 18)}...${url.slice(-10)}").`,
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, url, reason: 'L’URL deve iniziare con https://' };
  }

  if (parsed.pathname.length <= 1) {
    return { ok: false, url, reason: 'URL incompleto: manca il percorso /macros/s/.../exec.' };
  }

  if (parsed.hostname.includes('docs.google.com')) {
    return {
      ok: false,
      url,
      reason: 'Hai incollato il link del Foglio Google! Devi incollare l’URL della Web App Apps Script (script.google.com/.../exec).',
    };
  }

  if (parsed.pathname.endsWith('/dev')) {
    return {
      ok: false,
      url,
      reason: 'Hai incollato l’URL /dev di test. Usa l’URL di deployment che termina con /exec.',
    };
  }

  return { ok: true, url: parsed.toString() };
}

/**
 * Codifica in modo leggibile il tipo di serie e la nota esercizio dentro la colonna `note`
 * mantenendo piena compatibilità con il Foglio Google esistente (10 colonne invariate!).
 */
function encodeSetNote(setType?: SetType, setNote?: string, exNote?: string, isFirstSet = false): string {
  const parts: string[] = [];
  if (setType === 'warmup') parts.push('[W]');
  else if (setType === 'drop') parts.push('[D]');
  else if (setType === 'failure') parts.push('[F]');

  if (isFirstSet && exNote && exNote.trim()) {
    parts.push(`[ES: ${exNote.trim()}]`);
  }
  if (setNote && setNote.trim()) {
    parts.push(setNote.trim());
  }
  return parts.join(' ').trim();
}

function decodeExerciseFromRemote(ex: WorkoutExerciseRemote): WorkoutExerciseRemote {
  let exerciseNote = ex.note || '';
  const sets: WorkoutSetRemote[] = (ex.sets || []).map((s) => {
    let rawNote = String(s.note || '').trim();
    let setType: SetType = s.setType || 'normal';

    if (rawNote.startsWith('[W]')) {
      setType = 'warmup';
      rawNote = rawNote.slice(3).trim();
    } else if (rawNote.startsWith('[D]')) {
      setType = 'drop';
      rawNote = rawNote.slice(3).trim();
    } else if (rawNote.startsWith('[F]')) {
      setType = 'failure';
      rawNote = rawNote.slice(3).trim();
    }

    const exMatch = rawNote.match(/^\[ES:\s*([^\]]+)\]\s*(.*)$/);
    if (exMatch) {
      if (!exerciseNote) exerciseNote = exMatch[1].trim();
      rawNote = exMatch[2].trim();
    }

    return {
      serie_num: s.serie_num,
      peso_kg: s.peso_kg,
      ripetizioni: s.ripetizioni,
      setType,
      note: rawNote || undefined,
    };
  });

  return {
    name: ex.name,
    note: exerciseNote || undefined,
    sets,
  };
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 15000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) {
    throw new Error('Risposta vuota dal server Apps Script.');
  }
  const trimmed = text.trim();
  if (trimmed.startsWith('<')) {
    throw new Error(
      'Apps Script ha restituito una pagina HTML (controlla che l’accesso della Web App sia impostato su "Chiunque" e che l’URL finisca con /exec).',
    );
  }
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    throw new Error('Formato risposta non valido (atteso JSON da Apps Script).');
  }
}

export async function pingBackend(webAppUrl: string, token: string): Promise<ApiPingResult> {
  const check = validateAppsScriptUrl(webAppUrl);
  if (!check.ok) {
    return { ok: false, message: check.reason || 'URL della Web App non valido.' };
  }
  if (!token.trim()) {
    return { ok: false, message: 'Inserisci il token segreto condiviso.' };
  }

  try {
    const target = new URL(check.url);
    target.searchParams.set('action', 'ping');
    target.searchParams.set('token', token.trim());

    const res = await fetchWithTimeout(target.toString(), { method: 'GET' }, 12000);
    if (!res.ok) {
      return { ok: false, message: `Errore HTTP ${res.status}. Verifica l'URL del deployment.` };
    }
    const json = await parseJsonSafe(res);
    if (!json.ok) {
      return {
        ok: false,
        message: String(json.message || 'Token rifiutato dal backend.'),
      };
    }
    return {
      ok: true,
      normalizedUrl: check.url,
      totalRows: typeof json.totalRows === 'number' ? json.totalRows : undefined,
      message: `Connessione riuscita! (${Number(json.totalRows ?? 0)} serie salvate sul foglio)`,
    };
  } catch (err) {
    return { ok: false, message: formatNetworkError(err) };
  }
}

export async function pushWorkoutToSheet(
  webAppUrl: string,
  token: string,
  workout: Workout,
): Promise<ApiPushResult> {
  const check = validateAppsScriptUrl(webAppUrl);
  if (!check.ok) {
    return { ok: false, message: check.reason || 'URL Web App non configurato o non valido.' };
  }
  if (!token.trim()) {
    return { ok: false, message: 'Token segreto non configurato.' };
  }

  const encodedExercises = workout.exercises.map((ex) => ({
    name: ex.name,
    sets: ex.sets.map((s, idx) => ({
      serie_num: s.serie_num,
      peso_kg: s.peso_kg,
      ripetizioni: s.ripetizioni,
      note: encodeSetNote(s.setType, s.note, ex.note, idx === 0),
    })),
  }));

  const body = JSON.stringify({
    token: token.trim(),
    workout: {
      workout_id: workout.workout_id,
      timestamp: workout.timestamp,
      data: workout.data,
      utente: workout.utente,
      nome_workout: workout.nome_workout,
      note: workout.note || '',
      exercises: encodedExercises,
    },
  });

  try {
    const res = await fetchWithTimeout(
      check.url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body,
      },
      20000,
    );

    if (!res.ok) {
      return { ok: false, message: `Errore HTTP ${res.status} durante l'invio.` };
    }

    const json = await parseJsonSafe(res);
    if (!json.ok) {
      return { ok: false, message: String(json.message || 'Errore lato Apps Script.') };
    }

    return {
      ok: true,
      status: json.status === 'duplicate' ? 'duplicate' : 'created',
      insertedRows: typeof json.insertedRows === 'number' ? json.insertedRows : undefined,
      message: String(json.message || 'Sincronizzato!'),
    };
  } catch (err) {
    return { ok: false, message: formatNetworkError(err) };
  }
}

export async function fetchWorkoutsFromSheet(
  webAppUrl: string,
  token: string,
): Promise<ApiFetchResult> {
  const check = validateAppsScriptUrl(webAppUrl);
  if (!check.ok) {
    return { ok: false, workouts: [], message: check.reason || 'URL Web App non configurato o non valido.' };
  }
  if (!token.trim()) {
    return { ok: false, workouts: [], message: 'Token segreto non configurato.' };
  }

  try {
    const target = new URL(check.url);
    target.searchParams.set('token', token.trim());
    target.searchParams.set('_ts', String(Date.now()));

    const res = await fetchWithTimeout(target.toString(), { method: 'GET' }, 18000);
    if (!res.ok) {
      return { ok: false, workouts: [], message: `Errore HTTP ${res.status} nel download.` };
    }
    const json = await parseJsonSafe(res);
    if (!json.ok) {
      return {
        ok: false,
        workouts: [],
        message: String(json.message || 'Impossibile leggere il foglio condiviso.'),
      };
    }

    const rawList = Array.isArray(json.workouts) ? (json.workouts as RemoteWorkoutPayload[]) : [];
    const workouts: Workout[] = rawList
      .filter((w) => w && w.workout_id)
      .map((w) => ({
        workout_id: String(w.workout_id),
        timestamp: String(w.timestamp || ''),
        data: String(w.data || ''),
        utente: String(w.utente || 'Anonimo'),
        nome_workout: String(w.nome_workout || 'Allenamento'),
        note: String(w.note || ''),
        exercises: Array.isArray(w.exercises) ? w.exercises.map(decodeExerciseFromRemote) : [],
        syncStatus: 'synced',
        source: 'remote',
      }));

    return {
      ok: true,
      workouts,
      updatedAt: typeof json.updatedAt === 'string' ? json.updatedAt : new Date().toISOString(),
      message: `${workouts.length} allenamenti aggiornati dal foglio.`,
    };
  } catch (err) {
    return { ok: false, workouts: [], message: formatNetworkError(err) };
  }
}

function formatNetworkError(err: unknown): string {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return 'Timeout connessione: rete troppo lenta o server non raggiungibile.';
  }
  if (!navigator.onLine) {
    return 'Sei offline: i dati restano al sicuro in locale.';
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.toLowerCase().includes('failed to fetch') || msg.toLowerCase().includes('networkerror')) {
    return 'Connessione bloccata o assente. Verifica URL /exec, accesso "Chiunque" e rete.';
  }
  return msg;
}
