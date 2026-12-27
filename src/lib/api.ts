import type { Workout, WorkoutExerciseRemote } from '../types';

export interface ApiPingResult {
  ok: boolean;
  message: string;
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

function normalizeUrl(raw: string): string {
  return raw.trim();
}

function isValidAppsScriptUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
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
  const url = normalizeUrl(webAppUrl);
  if (!isValidAppsScriptUrl(url)) {
    return { ok: false, message: 'URL della Web App non valido.' };
  }
  if (!token.trim()) {
    return { ok: false, message: 'Inserisci il token segreto condiviso.' };
  }

  try {
    const target = new URL(url);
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
  const url = normalizeUrl(webAppUrl);
  if (!isValidAppsScriptUrl(url)) {
    return { ok: false, message: 'URL Web App non configurato o non valido.' };
  }
  if (!token.trim()) {
    return { ok: false, message: 'Token segreto non configurato.' };
  }

  const body = JSON.stringify({
    token: token.trim(),
    workout: {
      workout_id: workout.workout_id,
      timestamp: workout.timestamp,
      data: workout.data,
      utente: workout.utente,
      nome_workout: workout.nome_workout,
      note: workout.note || '',
      exercises: workout.exercises,
    },
  });

  try {
    // Usiamo text/plain;charset=utf-8 per evitare la richiesta OPTIONS preflight CORS
    // non supportata dalle Web App di Google Apps Script.
    const res = await fetchWithTimeout(
      url,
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
  const url = normalizeUrl(webAppUrl);
  if (!isValidAppsScriptUrl(url)) {
    return { ok: false, workouts: [], message: 'URL Web App non configurato o non valido.' };
  }
  if (!token.trim()) {
    return { ok: false, workouts: [], message: 'Token segreto non configurato.' };
  }

  try {
    const target = new URL(url);
    target.searchParams.set('token', token.trim());
    target.searchParams.set('_ts', String(Date.now())); // evita cache aggressive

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
        exercises: Array.isArray(w.exercises) ? w.exercises : [],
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
