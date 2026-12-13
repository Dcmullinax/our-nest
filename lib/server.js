// Shared server helpers for Our Nest. Secrets come only from Vercel environment variables.
const crypto = require('crypto');

const COOKIE = 'nest';
const YEAR = 400 * 24 * 3600; // browsers cap cookies at 400 days; each visit renews it

function env(name) {
  const v = process.env[name];
  if (!v) throw new Error('Missing setting ' + name);
  return v;
}

function sessionValue() {
  return crypto.createHmac('sha256', env('COOKIE_SECRET')).update('nest:v1:' + env('APP_PASSWORD')).digest('hex');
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

function signedIn(req) {
  return safeEqual(readCookie(req, COOKIE), sessionValue());
}

function setSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=${sessionValue()}; Max-Age=${YEAR}; Path=/; HttpOnly; Secure; SameSite=Lax`);
}

function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`);
}

function passwordOk(p) {
  return safeEqual(String(p || '').trim().toLowerCase(), env('APP_PASSWORD').trim().toLowerCase());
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

/* ---------- TV photos: read from the private Drive folder through Christina's own Apps Script ---------- */
let photoCache = { at: 0, v: [] };
async function photoList() {
  const base = process.env.PHOTO_SCRIPT_URL, key = process.env.PHOTO_SCRIPT_KEY;
  if (!base || !key) return [];
  if (Date.now() - photoCache.at < 15 * 60e3) return photoCache.v;
  try {
    const r = await fetch(base + '?photos=list&key=' + encodeURIComponent(key), { redirect: 'follow', signal: AbortSignal.timeout(6000) });
    const j = await r.json();
    photoCache = { at: Date.now(), v: Array.isArray(j.ids) ? j.ids : [] };
  } catch (e) { photoCache.at = Date.now(); /* keep the last list; try again in 15 min */ }
  return photoCache.v;
}
async function photoBytes(id) {
  const base = process.env.PHOTO_SCRIPT_URL, key = process.env.PHOTO_SCRIPT_KEY;
  if (!base || !key || !/^[A-Za-z0-9_-]{10,100}$/.test(id)) return null;
  const r = await fetch(base + '?photo=' + encodeURIComponent(id) + '&key=' + encodeURIComponent(key), { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  const j = await r.json();
  const m = String(j.data || '').match(/^data:([^;]+);base64,(.+)$/);
  return m ? { type: m[1], buf: Buffer.from(m[2], 'base64') } : null;
}

async function fullState(base) {
  const [s, wx, photos] = await Promise.all([base ? Promise.resolve(base) : rpc('nest_state'), weather(), photoList()]);
  s.weather = wx;
  s.photos = photos;
  return s;
}

function noStore(res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
}

module.exports = { signedIn, setSession, clearSession, passwordOk, rpc, fullState, photoBytes, noStore };
