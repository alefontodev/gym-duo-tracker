/**
 * =====================================================================
 *  GymDuo — Backend Google Apps Script (Web App)
 * =====================================================================
 *
 *  Come si usa:
 *  1. Apri il tuo Foglio Google condiviso con il tuo amico.
 *  2. Vai su Estensioni > Apps Script.
 *  3. Cancella il codice predefinito e incolla tutto questo file.
 *  4. Modifica il valore di SECRET_TOKEN qui sotto (scegli una password
 *     lunga e condividila SOLO con il tuo amico).
 *  5. Clicca "Salva" (icona dischetto).
 *  6. Clicca "Esegui il deployment" > "Nuovo deployment".
 *     - Tipo: "App web"
 *     - Esegui come: "Me" (il tuo account Google)
 *     - Chi ha accesso: "Chiunque" (fondamentale per evitare OAuth dall'app)
 *  7. Autorizza l'app e copia l'URL che finisce con /exec.
 *  8. Inserisci quell'URL e il SECRET_TOKEN dentro l'app GymDuo.
 *
 *  Struttura automatica del foglio "Allenamenti" (1 riga = 1 serie):
 *  workout_id | timestamp | data | utente | nome_workout | esercizio | serie_num | peso_kg | ripetizioni | note
 *
 *  NOTE IMPORTANTI:
 *  - Se aggiorni questo codice dopo il deployment, devi creare una
 *    "Nuova versione" dal menu "Esegui il deployment" > "Gestisci deployment".
 *  - Il foglio "Allenamenti" viene creato automaticamente al primo avvio.
 *  - Per sicurezza extra puoi anche salvare SECRET_TOKEN in:
 *    Impostazioni progetto > Proprietà script (chiave: SECRET_TOKEN).
 */

var SHEET_NAME = 'Allenamenti';

/**
 * ⚠️ CAMBIA QUESTO TOKEN con una stringa segreta personale!
 * Esempio: 'gymduo_2026_xK9pL2mQ7rT4vW8z'
 */
var DEFAULT_SECRET_TOKEN = 'CAMBIA_QUESTO_TOKEN_SEGRETO';

/**
 * Intestazioni esatte del foglio (una riga per ogni serie).
 */
var HEADERS = [
  'workout_id',
  'timestamp',
  'data',
  'utente',
  'nome_workout',
  'esercizio',
  'serie_num',
  'peso_kg',
  'ripetizioni',
  'note'
];

/**
 * Recupera il token segreto dalle Proprietà dello script se configurato,
 * altrimenti usa DEFAULT_SECRET_TOKEN definito sopra.
 */
function getSecretToken_() {
  try {
    var fromProps = PropertiesService.getScriptProperties().getProperty('SECRET_TOKEN');
    if (fromProps && String(fromProps).trim() !== '') {
      return String(fromProps).trim();
    }
  } catch (err) {
    // Fallback al token di default se PropertiesService non è disponibile
  }
  return String(DEFAULT_SECRET_TOKEN || '').trim();
}

/**
 * Verifica in modo sicuro il token inviato dal client.
 */
function isValidToken_(providedToken) {
  var expected = getSecretToken_();
  var received = String(providedToken || '').trim();
  if (!expected || expected === 'CAMBIA_QUESTO_TOKEN_SEGRETO') {
    // Blocchiamo comunque token vuoti ma avvisiamo chiaramente in caso di token errato.
    // Se vuoi testare al volo prima di cambiarlo, devi inserire lo stesso valore nell'app.
  }
  if (!received || received.length !== expected.length) {
    return false;
  }
  // Confronto constant-time semplice
  var diff = 0;
  for (var i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Crea o restituisce il foglio "Allenamenti" garantendo che le intestazioni esistano.
 */
function getOrCreateSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  // Se il foglio è vuoto o manca la prima riga di intestazioni, le scriviamo ora
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    styleHeaderRow_(sheet);
  } else {
    var firstRow = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
    var isEmptyHeader = firstRow.every(function (cell) {
      return String(cell || '').trim() === '';
    });
    if (isEmptyHeader) {
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      styleHeaderRow_(sheet);
    }
  }

  return sheet;
}

/**
 * Applica uno stile pulito alla riga di intestazione (solo una volta alla creazione).
 */
function styleHeaderRow_(sheet) {
  var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
  headerRange
    .setFontWeight('bold')
    .setBackground('#18181b')
    .setFontColor('#ecfdf5');
  sheet.setFrozenRows(1);
}

/**
 * Helper per restituire sempre risposte JSON pulite compatibili con
 * il redirect 302 tipico delle Web App di Google Apps Script.
 */
function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Estrae il body JSON da una richiesta POST in modo robusto.
 * L'app invia Content-Type: text/plain;charset=utf-8 per evitare il preflight CORS OPTIONS
 * che Google Apps Script non supporta nativamente.
 */
function parsePostBody_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return null;
  }
  try {
    return JSON.parse(e.postData.contents);
  } catch (err) {
    // Fallback se i dati arrivassero come form parameter "payload"
    if (e.parameter && e.parameter.payload) {
      return JSON.parse(e.parameter.payload);
    }
    throw new Error('JSON non valido nella richiesta POST.');
  }
}

/**
 * Converte un valore cella data in stringa YYYY-MM-DD (locale del foglio).
 */
function formatDateCell_(value) {
  if (!value) return '';
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
    var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Europe/Rome';
    return Utilities.formatDate(value, tz, 'yyyy-MM-dd');
  }
  return String(value).trim();
}

/**
 * Converte un valore cella timestamp in stringa ISO o leggibile.
 */
function formatTimestampCell_(value) {
  if (!value) return '';
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
    return value.toISOString();
  }
  return String(value).trim();
}

/**
 * Converte una stringa numerica (anche con virgola italiana) in numero.
 */
function toNumber_(value, fallback) {
  if (typeof value === 'number' && isFinite(value)) return value;
  var normalized = String(value == null ? '' : value).replace(',', '.').trim();
  if (normalized === '') return fallback;
  var parsed = Number(normalized);
  return isFinite(parsed) ? parsed : fallback;
}

/**
 * =====================================================================
 *  GET — Recupera tutti gli allenamenti salvati sul foglio
 * =====================================================================
 *  Parametri query supportati:
 *  - token  (obbligatorio): deve combaciare con SECRET_TOKEN
 *  - action (opzionale):    "ping" per verificare solo la connessione
 *  - utente (opzionale):    filtra per nome utente (case-insensitive)
 *  - data   (opzionale):    filtra per data esatta YYYY-MM-DD
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var token = params.token || '';

    if (!isValidToken_(token)) {
      return jsonResponse_({
        ok: false,
        error: 'UNAUTHORIZED',
        message: 'Token non valido o mancante.'
      });
    }

    var sheet = getOrCreateSheet_();

    // Endpoint leggero per il pulsante "Testa connessione" nelle Impostazioni
    if (params.action === 'ping') {
      return jsonResponse_({
        ok: true,
        status: 'pong',
        sheetName: SHEET_NAME,
        totalRows: Math.max(0, sheet.getLastRow() - 1),
        serverTime: new Date().toISOString()
      });
    }

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse_({
        ok: true,
        workouts: [],
        totalWorkouts: 0,
        updatedAt: new Date().toISOString()
      });
    }

    var values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    var filterUser = String(params.utente || '').trim().toLowerCase();
    var filterDate = String(params.data || '').trim();

    // Raggruppiamo le righe (una per serie) per workout_id
    var workoutMap = {};
    var workoutOrder = [];

    for (var i = 0; i < values.length; i++) {
      var row = values[i];
      var workoutId = String(row[0] || '').trim();
      if (!workoutId) continue;

      var timestamp = formatTimestampCell_(row[1]);
      var dataStr = formatDateCell_(row[2]);
      var utente = String(row[3] || '').trim();
      var nomeWorkout = String(row[4] || '').trim() || 'Allenamento';
      var esercizio = String(row[5] || '').trim();
      var serieNum = toNumber_(row[6], 1);
      var pesoKg = toNumber_(row[7], 0);
      var ripetizioni = toNumber_(row[8], 0);
      var note = String(row[9] || '').trim();

      if (filterUser && utente.toLowerCase() !== filterUser) continue;
      if (filterDate && dataStr !== filterDate) continue;

      if (!workoutMap[workoutId]) {
        workoutMap[workoutId] = {
          workout_id: workoutId,
          timestamp: timestamp,
          data: dataStr,
          utente: utente,
          nome_workout: nomeWorkout,
          note: '',
          exercises: [],
          _exerciseMap: {}
        };
        workoutOrder.push(workoutId);
      }

      var w = workoutMap[workoutId];

      // Manteniamo una nota di workout se presente nella prima riga senza esercizio
      // o come nota generica quando non è associata a una specifica serie
      if (!esercizio) {
        if (note && !w.note) w.note = note;
        continue;
      }

      if (!w._exerciseMap[esercizio]) {
        var exObj = {
          name: esercizio,
          sets: []
        };
        w._exerciseMap[esercizio] = exObj;
        w.exercises.push(exObj);
      }

      w._exerciseMap[esercizio].sets.push({
        serie_num: serieNum,
        peso_kg: pesoKg,
        ripetizioni: ripetizioni,
        note: note
      });
    }

    var workouts = workoutOrder.map(function (id) {
      var w = workoutMap[id];
      // Ordiniamo le serie per numero crescente dentro ogni esercizio
      for (var eIdx = 0; eIdx < w.exercises.length; eIdx++) {
        w.exercises[eIdx].sets.sort(function (a, b) {
          return a.serie_num - b.serie_num;
        });
      }
      delete w._exerciseMap;
      return w;
    });

    // Ordiniamo dal più recente al più vecchio
    workouts.sort(function (a, b) {
      var timeA = a.timestamp || a.data || '';
      var timeB = b.timestamp || b.data || '';
      return timeB.localeCompare(timeA);
    });

    return jsonResponse_({
      ok: true,
      workouts: workouts,
      totalWorkouts: workouts.length,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: 'SERVER_ERROR',
      message: String(err && err.message ? err.message : err)
    });
  }
}

/**
 * =====================================================================
 *  POST — Salva un allenamento completato sul foglio (idempotente)
 * =====================================================================
 *  Usa LockService.getScriptLock() per evitare conflitti se entrambi
 *  gli utenti salvano un allenamento nello stesso identico istante.
 *  Evita duplicati controllando se workout_id è già presente in colonna A.
 *
 *  Body JSON atteso:
 *  {
 *    "token": "...",
 *    "workout": {
 *      "workout_id": "uuid-...",
 *      "timestamp": "2026-04-01T18:30:00.000Z",
 *      "data": "2026-04-01",
 *      "utente": "Marco",
 *      "nome_workout": "Push A",
 *      "note": "Ottima sessione",
 *      "exercises": [
 *        {
 *          "name": "Panca piana bilanciere",
 *          "sets": [
 *            { "serie_num": 1, "peso_kg": 80, "ripetizioni": 8, "note": "" }
 *          ]
 *        }
 *      ]
 *    }
 *  }
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = false;

  try {
    var payload = parsePostBody_(e);
    if (!payload) {
      return jsonResponse_({
        ok: false,
        error: 'BAD_REQUEST',
        message: 'Body della richiesta mancante.'
      });
    }

    var token = payload.token || (e && e.parameter ? e.parameter.token : '');
    if (!isValidToken_(token)) {
      return jsonResponse_({
        ok: false,
        error: 'UNAUTHORIZED',
        message: 'Token non valido o mancante.'
      });
    }

    var workout = payload.workout || payload;
    var workoutId = String(workout.workout_id || '').trim();
    if (!workoutId) {
      return jsonResponse_({
        ok: false,
        error: 'VALIDATION_ERROR',
        message: 'workout_id obbligatorio mancante.'
      });
    }

    // Acquisiamo il lock esclusivo fino a 20 secondi per gestire scritture simultanee
    hasLock = lock.tryLock(20000);
    if (!hasLock) {
      return jsonResponse_({
        ok: false,
        error: 'LOCK_TIMEOUT',
        message: 'Il foglio è momentaneamente occupato. Riprova tra qualche secondo.'
      });
    }

    var sheet = getOrCreateSheet_();
    var lastRow = sheet.getLastRow();

    // Controllo anti-duplicati sulla colonna A (workout_id)
    if (lastRow > 1) {
      var existingIds = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < existingIds.length; i++) {
        if (String(existingIds[i][0] || '').trim() === workoutId) {
          return jsonResponse_({
            ok: true,
            status: 'duplicate',
            workout_id: workoutId,
            insertedRows: 0,
            message: 'Allenamento già presente nel foglio (duplicato ignorato).'
          });
        }
      }
    }

    var timestamp = String(workout.timestamp || new Date().toISOString()).trim();
    var dataStr = String(workout.data || '').trim() || formatDateCell_(new Date());
    var utente = String(workout.utente || 'Anonimo').trim();
    var nomeWorkout = String(workout.nome_workout || 'Allenamento').trim();
    var workoutNote = String(workout.note || '').trim();
    var exercises = Array.isArray(workout.exercises) ? workout.exercises : [];

    var rowsToInsert = [];

    for (var exIdx = 0; exIdx < exercises.length; exIdx++) {
      var ex = exercises[exIdx];
      var exName = String((ex && (ex.name || ex.esercizio)) || '').trim();
      var sets = (ex && Array.isArray(ex.sets)) ? ex.sets : [];

      if (!exName || sets.length === 0) continue;

      for (var sIdx = 0; sIdx < sets.length; sIdx++) {
        var s = sets[sIdx] || {};
        var serieNum = toNumber_(s.serie_num, sIdx + 1);
        var pesoKg = toNumber_(s.peso_kg, 0);
        var ripetizioni = toNumber_(s.ripetizioni, 0);
        var setNote = String(s.note || '').trim();

        // Se l'allenamento ha una nota generale, la riportiamo nella prima riga se non c'è nota serie
        var finalNote = setNote;
        if (!finalNote && rowsToInsert.length === 0 && workoutNote) {
          finalNote = workoutNote;
        }

        rowsToInsert.push([
          workoutId,
          timestamp,
          dataStr,
          utente,
          nomeWorkout,
          exName,
          serieNum,
          pesoKg,
          ripetizioni,
          finalNote
        ]);
      }
    }

    // Se per qualche motivo l'utente salva un allenamento con solo note senza serie
    if (rowsToInsert.length === 0) {
      rowsToInsert.push([
        workoutId,
        timestamp,
        dataStr,
        utente,
        nomeWorkout,
        '',
        0,
        0,
        0,
        workoutNote
      ]);
    }

    // Scrittura atomica in un'unica chiamata (molto più veloce di appendRow in ciclo)
    var startRow = lastRow + 1;
    sheet.getRange(startRow, 1, rowsToInsert.length, HEADERS.length).setValues(rowsToInsert);
    SpreadsheetApp.flush();

    return jsonResponse_({
      ok: true,
      status: 'created',
      workout_id: workoutId,
      insertedRows: rowsToInsert.length,
      message: 'Allenamento salvato sul Foglio Google.'
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: 'SERVER_ERROR',
      message: String(err && err.message ? err.message : err)
    });
  } finally {
    if (hasLock) {
      lock.releaseLock();
    }
  }
}

/**
 * Funzione di utilità eseguibile manualmente dall'editor Apps Script
 * per inizializzare subito il foglio "Allenamenti" e verificare i permessi.
 */
function inizializzaFoglio() {
  var sheet = getOrCreateSheet_();
  Logger.log('Foglio pronto: ' + sheet.getName() + ' (righe: ' + sheet.getLastRow() + ')');
}
