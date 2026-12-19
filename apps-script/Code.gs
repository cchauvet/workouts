/**
 * Workout log sync for the Workouts phone app.
 * Paste this into Extensions > Apps Script of your workout Google Sheet,
 * run setup() once, then deploy it as a web app (see README).
 */
const SETS = 'Sets';
const SESSIONS = 'Sessions';
const SET_HEADERS = ['Date', 'Time', 'Workout', 'Location', 'Exercise', 'Round', 'Reps', 'Weight (kg)', 'Exercise note', 'Session ID', 'Set ID', 'Exercise ID', 'Set'];
const SESSION_HEADERS = ['Date', 'Time', 'Workout', 'Location', 'Cardio machine', 'Planned (min)', 'Done (min)', 'Effort (1-10)', 'Rounds logged', 'Workout note', 'Session ID', 'Synced at'];

/** Run once from the editor: creates the tabs and a sync key. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  ensureSheet_(ss, SESSIONS, SESSION_HEADERS);
  ensureSheet_(ss, SETS, SET_HEADERS);
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('SYNC_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    props.setProperty('SYNC_KEY', key);
  }
  Logger.log('Your sync key: ' + key);
  try { SpreadsheetApp.getUi().alert('Setup done. Your sync key is:\n\n' + key + '\n\nCopy it into the app (Settings > Sync key).'); } catch (e) {}
  return key;
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'ping') {
    if (!keyOk_(p.key)) return json_({ ok: false, error: 'the sync key does not match' });
    return json_({ ok: true, sheet: SpreadsheetApp.getActive().getName() });
  }
  return json_({ ok: true, info: 'Workout log sync is running.' });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad data' }); }
  if (!keyOk_(body.key)) return json_({ ok: false, error: 'the sync key does not match' });
  if (body.action !== 'session' || !body.session) return json_({ ok: false, error: 'unknown request' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const sessSheet = ensureSheet_(ss, SESSIONS, SESSION_HEADERS);
    const setSheet = ensureSheet_(ss, SETS, SET_HEADERS);
    const s = body.session;
    const tz = s.timeZone || ss.getSpreadsheetTimeZone();
    const start = new Date(s.startedAt);
    const day = Utilities.formatDate(start, tz, 'yyyy-MM-dd');
    const time = Utilities.formatDate(start, tz, 'HH:mm');

    // Skip anything already saved (the phone may retry)
    const seenSession = columnValues_(sessSheet, SESSION_HEADERS.indexOf('Session ID') + 1);
    const seenSet = columnValues_(setSheet, SET_HEADERS.indexOf('Set ID') + 1);
    const rows = (s.rows || []).filter(function (r) { return !seenSet[r.setId]; }).map(function (r) {
      return [day, time, clean_(s.workout), clean_(s.location), clean_(r.exercise), r.round == null ? '' : r.round,
        r.reps == null ? '' : r.reps, r.weightKg == null ? '' : r.weightKg, clean_(r.exerciseNote), s.id, r.setId, r.exerciseId, r.set || ''];
    });
    if (rows.length) setSheet.getRange(setSheet.getLastRow() + 1, 1, rows.length, SET_HEADERS.length).setValues(rows);
    if (!seenSession[s.id]) {
      const logged = (s.rows || []).filter(function (r) { return r.reps != null || r.weightKg != null; }).length;
      sessSheet.appendRow([day, time, clean_(s.workout), clean_(s.location), clean_(s.cardio), s.plannedMin, s.activeMin,
        s.rpe == null ? '' : s.rpe, logged, clean_(s.note), s.id, new Date()]);
    }
    return json_({ ok: true, added: rows.length });
  } finally {
    lock.releaseLock();
  }
}

function keyOk_(k) {
  const key = PropertiesService.getScriptProperties().getProperty('SYNC_KEY');
  return !!key && k === key;
}
function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function columnValues_(sh, col) {
  const out = {};
  const n = sh.getLastRow();
  if (n < 2) return out;
  sh.getRange(2, col, n - 1, 1).getValues().forEach(function (r) { if (r[0]) out[r[0]] = true; });
  return out;
}
// Stops text that starts with = + - @ being read as a formula
function clean_(v) {
  v = v == null ? '' : String(v);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
