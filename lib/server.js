// Shared server helpers for Our Nest. Secrets come only from Vercel environment variables.
const crypto = require('crypto');
const W = require('./where');

const COOKIE = 'nest';
const YEAR = 400 * 24 * 3600; // browsers cap cookies at 400 days; each visit renews it

function env(name) {
  const v = process.env[name];
  if (!v) throw new Error('Missing setting ' + name);
  return v;
}

/* ---------- sign-in: one login each. Danny uses the house password (APP_PASSWORD), Christina has her own. ---------- */
const PEOPLE = { danny: 'Danny', christina: 'Christina' };
function personPassword(who) {
  if (who === 'danny') return env('APP_PASSWORD');
  if (who === 'christina') return process.env.CHRISTINA_PASSWORD || '';
  return '';
}

// Cookie is "who.signature". A plain signature with no name is the old shared sign-in (house password):
// it still works, so no phone is signed out; the app asks once who is using it.
function sessionValue(who) {
  if (!who) return crypto.createHmac('sha256', env('COOKIE_SECRET')).update('nest:v1:' + env('APP_PASSWORD')).digest('hex');
  const pw = personPassword(who);
  if (!pw) return '';
  return who + '.' + crypto.createHmac('sha256', env('COOKIE_SECRET')).update('nest:v2:' + who + ':' + pw).digest('hex');
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Returns null when signed out, else { who: 'danny' | 'christina' | '' } ('' = old shared sign-in).
function signedIn(req) {
  const c = readCookie(req, COOKIE);
  if (!c) return null;
  const dot = c.indexOf('.');
  if (dot > 0) {
    const who = c.slice(0, dot);
    if (!PEOPLE[who]) return null;
    const want = sessionValue(who);
    return want && safeEqual(c, want) ? { who } : null;
  }
  return safeEqual(c, sessionValue('')) ? { who: '' } : null;
}

function setSession(res, who) {
  res.setHeader('Set-Cookie', `${COOKIE}=${sessionValue(who || '')}; Max-Age=${YEAR}; Path=/; HttpOnly; Secure; SameSite=Lax`);
}

function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`);
}

// Which person this password belongs to, or '' if none.
function passwordWho(p) {
  const norm = (x) => String(x || '').trim().toLowerCase();
  const given = norm(p);
  if (!given) return '';
  let hit = '';
  for (const who of Object.keys(PEOPLE)) {
    const pw = norm(personPassword(who));
    if (pw && safeEqual(given, pw) && !hit) hit = who;
  }
  return hit;
}

async function rpc(fn, args) {
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env('SUPABASE_PUBLISHABLE_KEY'),
      Authorization: 'Bearer ' + env('SUPABASE_PUBLISHABLE_KEY'),
    },
    body: JSON.stringify(Object.assign({ p_token: env('NEST_API_TOKEN') }, args || {})),
  });
  if (!r.ok) throw new Error('Database error ' + r.status + ': ' + (await r.text()).slice(0, 200));
  return r.json();
}

/* ---------- weather: Open-Meteo, Loudon TN, cached 30 min per server ---------- */
let wxCache = { at: 0, v: null };
function wxKind(code) {
  if (code <= 1) return 'sun';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
  return 'cloud';
}
async function weather() {
  if (wxCache.v && Date.now() - wxCache.at < 30 * 60e3) return wxCache.v;
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=35.73&longitude=-84.33' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min' +
      '&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=3';
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return wxCache.v;
    const d = (await r.json()).daily;
    const days = d.time.map((t, i) => ({ date: t, c: wxKind(d.weather_code[i]), hi: Math.round(d.temperature_2m_max[i]), lo: Math.round(d.temperature_2m_min[i]) }));
    wxCache = { at: Date.now(), v: days };
    return days;
  } catch (e) {
    return wxCache.v;
  }
}

/* ---------- TV photos: kept in the database (nest.photos), only reachable with the server's secret token ---------- */
async function photoList() {
  const rows = await rpc('nest_photo_list');
  return Array.isArray(rows) ? rows : [];
}
async function photoBytes(id, thumb) {
  if (!/^[a-z0-9]{6,40}$/.test(id)) return null;
  const b64 = await rpc('nest_photo_get', { p_id: id, p_thumb: !!thumb });
  return b64 ? { type: 'image/jpeg', buf: Buffer.from(String(b64).replace(/\s+/g, ''), 'base64') } : null;
}
async function photoAdd(p) { return rpc('nest_photo_add', p); }
async function photoDel(id) { return rpc('nest_photo_del', { p_id: id }); }

/* ---------- Vandalize (friends' wall): read-only here. Its own locked schema and its own token (VANDAL_API_TOKEN). ---------- */
let friendCache = { at: 0, v: null };
async function vrpc(fn, args) {
  const tok = process.env.VANDAL_API_TOKEN;
  if (!tok) return null;
  const key = env('SUPABASE_PUBLISHABLE_KEY');
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key },
    body: JSON.stringify(Object.assign({ p_token: tok }, args || {})),
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw new Error('Vandalize error ' + r.status);
  return r.json();
}
// Friends' photos (ids) and events for the TV. Everything there already vanishes 7 days after posting.
async function friends() {
  if (friendCache.v && Date.now() - friendCache.at < 60e3) return friendCache.v;
  try {
    const rows = await vrpc('vandal_list');
    if (!Array.isArray(rows)) return { photos: [], events: [] };
    const v = {
      photos: rows.filter((p) => p.kind === 'photo' && p.photo).map((p) => p.id),
      events: rows.filter((p) => p.kind === 'event' && p.date).map((p) => ({ title: p.title, date: p.date, time: p.time, place: p.place, by: p.by })),
    };
    friendCache = { at: Date.now(), v };
    return v;
  } catch (e) { console.error(e); return friendCache.v || { photos: [], events: [] }; }
}
async function friendPhoto(id) {
  if (!/^[a-f0-9]{20}$/.test(id)) return null;
  const b64 = await vrpc('vandal_img', { p_id: id, p_thumb: false });
  return b64 ? { type: 'image/jpeg', buf: Buffer.from(String(b64).replace(/\s+/g, ''), 'base64') } : null;
}

/* ---------- old Drive folder, read through Christina's Apps Script: only used to bring old photos over once ---------- */
let driveCache = { at: 0, v: [] };
async function driveList() {
  const base = process.env.PHOTO_SCRIPT_URL, key = process.env.PHOTO_SCRIPT_KEY;
  if (!base || !key) return [];
  if (Date.now() - driveCache.at < 15 * 60e3) return driveCache.v;
  try {
    const r = await fetch(base + '?photos=list&key=' + encodeURIComponent(key), { redirect: 'follow', signal: AbortSignal.timeout(6000) });
    const j = await r.json();
    driveCache = { at: Date.now(), v: Array.isArray(j.ids) ? j.ids : [] };
  } catch (e) { driveCache.at = Date.now(); /* keep the last list; try again in 15 min */ }
  return driveCache.v;
}
async function driveBytes(id) {
  const base = process.env.PHOTO_SCRIPT_URL, key = process.env.PHOTO_SCRIPT_KEY;
  if (!base || !key || !/^[A-Za-z0-9_-]{10,100}$/.test(id)) return null;
  const r = await fetch(base + '?photo=' + encodeURIComponent(id) + '&key=' + encodeURIComponent(key), { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  const j = await r.json();
  const m = String(j.data || '').match(/^data:([^;]+);base64,(.+)$/);
  return m ? { type: m[1], buf: Buffer.from(m[2], 'base64') } : null;
}

/* ---------- notes between Christina and Danny ---------- */
// Each person gets the notes to or from them. Anyone else (the TV) only learns who has an unseen note, never the words.
// A note is a little ping, not a chat: it disappears a day after it has been seen.
const NOTE_KEEP_MS = 24 * 3600e3;
function noteGone(m, now) { return !!m.seen && (now || Date.now()) - Date.parse(m.seen) > NOTE_KEEP_MS; }
function messagesFor(all, who) {
  const now = Date.now();
  const rows = (Array.isArray(all) ? all : []).filter((m) => !noteGone(m, now));
  if (!who) return rows.filter((m) => !m.seen).map((m) => ({ id: m.id, from: m.from, to: m.to, seen: '' }));
  return rows.filter((m) => m.from === who || m.to === who).slice(-30);
}

async function fullState(base, who) {
  const [s, wx, list, drive, fr] = await Promise.all([
    base ? Promise.resolve(base) : rpc('nest_state'), weather(),
    photoList().catch((e) => { console.error(e); return []; }), driveList(), friends(),
  ]);
  s.friendPhotos = fr.photos;
  s.friendEvents = fr.events;
  s.Messages = messagesFor(s.Messages, who || '');
  s.Where = W.whereView(s.Where); // place names only: no coordinates or phone passwords reach the page
  s.me = who || '';
  s.build = String(process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 12); // lets open phones notice a new version
  s.weather = wx;
  s.photos = list.map((p) => p.id);
  s.photoInfo = list.map((p) => ({ id: p.id, by: p.by, added: p.added }));
  // Drive photos not brought over yet (the Photos screen offers a one-tap move).
  const moved = new Set(list.map((p) => p.src).filter(Boolean));
  s.drivePhotos = drive.filter((id) => !moved.has(id));
  return s;
}

function noStore(res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
}

module.exports = { safeEqual, noteGone, PEOPLE, signedIn, setSession, clearSession, passwordWho, rpc, fullState, photoBytes, friendPhoto, photoAdd, photoDel, driveBytes, noStore };
