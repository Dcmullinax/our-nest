// Phone alerts (Web Push). Each phone that turns alerts on is one row in the database tab "Push":
// id (hash of the phone's push address), who (danny | christina), sub (the push address, JSON), prefs (JSON), added.
// These rows never go to the page: fullState strips them, applyOps refuses the tab.
const crypto = require('crypto');
const webpush = require('web-push');
const S = require('./server');

const KINDS = ['trash', 'bills', 'pets', 'upkeep', 'birthdays', 'notes'];
const DEFAULT_PREFS = { trash: true, bills: true, pets: true, upkeep: true, birthdays: true, notes: true };
const NAMES = { danny: 'Danny', christina: 'Christina' };

function ready() {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return false;
  webpush.setVapidDetails('mailto:alerts@mullinaxnest.invalid', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  return true;
}
function subId(endpoint) { return crypto.createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 24); }
function cleanPrefs(p) { const o = {}; KINDS.forEach((k) => { o[k] = p && typeof p[k] === 'boolean' ? p[k] : DEFAULT_PREFS[k]; }); return o; }
function parse(v, d) { try { return JSON.parse(v); } catch (e) { return d; } }
function rows(state) { return (state.Push || []).map((r) => ({ id: r.id, who: r.who, sub: parse(r.sub, null), prefs: cleanPrefs(parse(r.prefs, {})) })).filter((r) => r.sub && NAMES[r.who]); }

// What the page may know: this person's phones (id + choices), never the push addresses.
function mine(state, who) { return rows(state).filter((r) => r.who === who).map((r) => ({ id: r.id, prefs: r.prefs })); }

function validSub(s) {
  return s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 &&
    s.keys && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string' && s.keys.p256dh.length < 200 && s.keys.auth.length < 100;
}

async function save(who, sub, prefs) {
  if (!validSub(sub)) throw new Error('bad subscription');
  const row = { id: subId(sub.endpoint), who, sub: JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }), prefs: JSON.stringify(cleanPrefs(prefs)), added: new Date().toISOString() };
  return { id: row.id, base: await S.rpc('nest_apply', { p_ops: [{ t: 'upsert', tab: 'Push', row }] }) };
}
async function setPrefs(who, id, prefs) {
  const st = await S.rpc('nest_state');
  if (!rows(st).some((r) => r.id === id && r.who === who)) return st;
  return S.rpc('nest_apply', { p_ops: [{ t: 'set', tab: 'Push', key: id, col: 'prefs', value: JSON.stringify(cleanPrefs(prefs)) }] });
}
async function remove(who, id) {
  const st = await S.rpc('nest_state');
  if (!rows(st).some((r) => r.id === id && r.who === who)) return st;
  return S.rpc('nest_apply', { p_ops: [{ t: 'del', tab: 'Push', key: id }] });
}

// Send one message to the given phones. Phones that are gone (410/404) are removed.
async function send(subs, msg) {
  if (!ready() || !subs.length) return 0;
  let n = 0; const gone = [];
  await Promise.all(subs.map(async (r) => {
    try { await webpush.sendNotification(r.sub, JSON.stringify(msg), { TTL: 6 * 3600, urgency: 'normal' }); n++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) gone.push(r.id); else console.error('push', e.statusCode, e.body); }
  }));
  if (gone.length) await S.rpc('nest_apply', { p_ops: gone.map((id) => ({ t: 'del', tab: 'Push', key: id })) }).catch(() => {});
  return n;
}

/* ---------- the morning summary: the same rules as the app's Reminders, in Loudon's time zone ---------- */
const DAY = 864e5;
function nyToday() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return { iso: g('year') + '-' + g('month') + '-' + g('day'), hour: parseInt(g('hour'), 10) % 24 };
}
function dn(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
function addMonths(t, n) { const d = new Date(t), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, dim)); return d.getTime(); }
function step(t, rep, i) {
  return rep === 'weekly' ? t + 7 * i * DAY : rep === 'biweekly' ? t + 14 * i * DAY : rep === 'monthly' ? addMonths(t, i) : rep === 'quarterly' ? addMonths(t, 3 * i) :
    rep === 'halfyearly' ? addMonths(t, 6 * i) : rep === 'yearly' ? addMonths(t, 12 * i) : t;
}
function firstAfter(t, rep, after) { if (!rep || rep === 'none') return t > after ? t : null; for (let i = 0; i < 6000; i++) { const x = step(t, rep, i); if (x > after) return x; } return null; }
function kindOf(e) { return /^(event|birthday|bill|renewal|pet)$/.test(e.kind || '') ? e.kind : (/birthday/i.test(e.name || '') ? 'birthday' : 'event'); }
const yes = (v) => /^(yes|true|y|1|x)$/i.test(String(v || '').trim());
function money(v) { const n = parseFloat(String(v || '').replace(/[$,\s]/g, '')); return isNaN(n) ? '' : ' ($' + (n % 1 ? n.toFixed(2) : n) + ')'; }
function ampm(v) { const m = /^(\d{1,2}):(\d{2})/.exec(v || ''); if (!m) return v; const h = +m[1]; return (h % 12 || 12) + ':' + m[2] + (h >= 12 ? ' PM' : ' AM'); }
function inDays(d) { return d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'in ' + d + ' days'; }

// Lines for each kind, each tagged with who it is for ('' = both).
function morningLines(st, todayIso) {
  const T = dn(todayIso), out = [];
  const settings = {}; (st.Settings || []).forEach((r) => { settings[r.key] = r.value; });
  const wd = new Date(T).getUTCDay();
  if (String(settings.trashDays || '').split(',').map((x) => parseInt(x, 10)).includes(wd)) out.push({ k: 'trash', who: '', t: '🗑️ Trash day: bins out to the curb this morning' });
  (st.Events || []).forEach((e) => {
    const t0 = dn(e.date); if (t0 == null) return; const k = kindOf(e), who = /^(Christina|Danny)$/.test(e.who || '') ? e.who.toLowerCase() : '';
    if (k === 'bill' || k === 'renewal') {
      const auto = yes(e.autopay);
      const due = auto ? firstAfter(t0, e.repeat, T - 1) : firstAfter(t0, e.repeat, e.paid ? dn(e.paid) : t0 - 1);
      if (due == null) return; const d = Math.round((due - T) / DAY);
      if (auto && k === 'bill') return; // pays itself
      if (k === 'renewal' && d === 3) out.push({ k: 'bills', who, t: '🔁 ' + e.name + ' renews in 3 days' + money(e.amount) });
      else if (!auto && (d === 3 || d === 0)) out.push({ k: 'bills', who, t: '💵 ' + e.name + ' due ' + inDays(d) + money(e.amount) });
      else if (!auto && (d === -1 || d === -7)) out.push({ k: 'bills', who, t: '💵 ' + e.name + ' is ' + (-d) + (d === -1 ? ' day' : ' days') + ' late' + money(e.amount) });
    } else if (k === 'birthday') {
      const t = firstAfter(t0, 'yearly', T - 1); if (t == null) return; const d = Math.round((t - T) / DAY);
      const y0 = new Date(t0).getUTCFullYear(), age = y0 > 1904 ? new Date(t).getUTCFullYear() - y0 : 0;
      if (d === 0 || d === 3) out.push({ k: 'birthdays', who: '', t: '🎂 ' + e.name + ' ' + inDays(d) + (age ? ' (turns ' + age + ')' : '') });
    } else if (k === 'pet') {
      const t = firstAfter(t0, e.repeat, T - 1); if (t == null) return; const d = Math.round((t - T) / DAY);
      if (d === 0 || d === 1) out.push({ k: 'pets', who: '', t: '🐾 ' + (e.pet ? e.pet + ': ' : '') + e.name + ' ' + inDays(d) + (e.time ? ' at ' + ampm(e.time) : '') });
    }
  });
  (st.Upkeep || []).forEach((u) => {
    const last = dn(u.lastDone); if (last == null) return; const m = Math.max(1, parseFloat(u.everyMonths) || 1);
    const due = u.unit === 'weeks' ? last + 7 * m * DAY : u.unit === 'days' ? last + m * DAY : addMonths(last, m); const d = Math.round((due - T) / DAY);
    if (u.pet) {
      const food = /food|kibble|litter|bag/i.test(u.task || '');
      if (d === 3 || d === 0) out.push({ k: 'pets', who: '', t: '🐾 ' + u.pet + ': ' + u.task + (food ? ' runs out ' : ' due ') + inDays(d) });
    } else if (d === 0 || d === -7) out.push({ k: 'upkeep', who: '', t: '🏠 ' + u.task + (d === 0 ? ' is due today' : ' is a week overdue') });
  });
  return out;
}

// Called once each morning. Builds each person's summary from what each phone asked for.
async function morning(force) {
  const st = await S.rpc('nest_state'), now = nyToday();
  const settings = {}; (st.Settings || []).forEach((r) => { settings[r.key] = r.value; });
  const hour = parseInt(settings.pushHour || '7', 10);
  if (!force && (now.hour !== hour || settings.pushLast === now.iso)) return { skipped: true, hour: now.hour };
  const lines = morningLines(st, now.iso), subs = rows(st); let sent = 0;
  for (const r of subs) {
    const mine = lines.filter((l) => r.prefs[l.k] && (!l.who || l.who === r.who)).map((l) => l.t);
    if (!mine.length) continue;
    sent += await send([r], { title: mine.length === 1 ? 'Our Nest' : 'Our Nest · ' + mine.length + ' things today', body: mine.slice(0, 6).join('\n'), tag: 'morning-' + now.iso, url: '/' });
  }
  if (!force) await S.rpc('nest_apply', { p_ops: [{ t: 'upsert', tab: 'Settings', row: { key: 'pushLast', value: now.iso } }] });
  return { sent, lines: lines.length };
}

// A note to someone: tell their phones right away (words stay in the app).
async function noteAlert(st, to, from) {
  const subs = rows(st).filter((r) => r.who === to && r.prefs.notes);
  return send(subs, { title: 'Our Nest', body: '💌 New note from ' + NAMES[from], tag: 'note', url: '/' }).catch(() => 0);
}

module.exports = { ready, mine, save, setPrefs, remove, send, rows, morning, morningLines, noteAlert, KINDS };
