// "Where we are": each phone's OwnTracks app reports to /api/where, and Our Nest keeps only the newest spot per person.
// Sharing is off until each person turns on their own, and either can pause it. Raw coordinates never reach the page:
// the page only gets a place name ("Home"), a time and the battery level.
const crypto = require('crypto');

const STALE_MS = 3 * 3600e3; // older than this shows "last seen" in grey
const TIDS = { christina: 'CM', danny: 'DM' };

function yes(v) { return /^(yes|true|1)$/i.test(String(v || '').trim()); }
function num(v) { const n = parseFloat(v); return isFinite(n) ? n : null; }

// Each person's phone password, made from the server secret + a random "generation" in their row.
// "Make a new password" changes the generation, so the old one stops working at once.
function phoneKey(who, gen) {
  const secret = process.env.COOKIE_SECRET || '';
  if (!secret || !gen) return '';
  return crypto.createHmac('sha256', secret).update('where:v1:' + who + ':' + gen).digest('base64')
    .replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
}
function newGen() { return crypto.randomBytes(9).toString('hex'); }

function rowFor(state, who) { return ((state && state.Where) || []).find((r) => r.who === who) || null; }
function places(state) {
  return ((state && state.Places) || []).map((p) => ({ id: p.id, name: String(p.name || '').trim(), lat: num(p.lat), lon: num(p.lon), r: num(p.r) || 150 }))
    .filter((p) => p.name && p.lat != null && p.lon != null);
}

// Meters between two spots.
function dist(a, b, c, d) {
  const R = 6371000, rad = Math.PI / 180, x = (c - a) * rad, y = (d - b) * rad;
  const h = Math.sin(x / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function placeAt(list, lat, lon) {
  let best = null, bd = Infinity;
  for (const p of list) { const d = dist(lat, lon, p.lat, p.lon); if (d <= p.r && d < bd) { best = p; bd = d; } }
  return best ? best.name : '';
}
function sameName(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }

// What the page may see: no coordinates, no passwords.
function whereView(rows) {
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!TIDS[r.who] || !yes(r.on)) continue;
    const paused = yes(r.paused);
    out.push({
      who: r.who, paused,
      place: paused ? '' : r.place || '', since: paused ? '' : r.since || '', at: paused ? '' : r.at || '',
      batt: paused ? '' : r.batt || '', left: paused ? '' : r.left || '', leftAt: paused ? '' : r.leftAt || '',
    });
  }
  return out;
}

// Turns one OwnTracks message into database changes for that person's row (or null when there is nothing to save).
function update(row, msg, list) {
  if (!msg || typeof msg !== 'object') return null;
  const tst = num(msg.tst);
  if (tst == null || tst < 1.6e9 || tst > Date.now() / 1000 + 600) return null;
  const when = new Date(tst * 1000).toISOString();
  // Phones queue messages while offline: never let an old one overwrite a newer spot.
  if (row.at && Date.parse(row.at) > tst * 1000 + 1000) return null;
  const set = { at: when };
  let place = row.place || '';
  if (msg._type === 'location') {
    const lat = num(msg.lat), lon = num(msg.lon), acc = num(msg.acc);
    if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    Object.assign(set, { lat: lat.toFixed(5), lon: lon.toFixed(5), acc: acc == null ? '' : String(Math.round(acc)) });
    if (num(msg.batt) != null) set.batt = String(Math.max(0, Math.min(100, Math.round(num(msg.batt)))));
    const inr = Array.isArray(msg.inregions) ? msg.inregions.map(String).filter(Boolean) : [];
    // Trust the phone's own places first; else match Our Nest's places; a very rough fix keeps the last answer.
    if (inr.length) place = inr.find((n) => sameName(n, place)) || inr[0];
    else if (acc == null || acc <= 1000) place = placeAt(list, lat, lon);
  } else if (msg._type === 'transition') {
    const desc = String(msg.desc || '').trim().slice(0, 60);
    if (!desc) return null;
    if (msg.event === 'enter') place = desc;
    else if (msg.event === 'leave') { if (!place || sameName(place, desc)) place = ''; else return null; }
    else return null;
  } else return null;
  place = String(place).slice(0, 60);
  if (!sameName(place, row.place)) {
    set.place = place;
    set.since = when;
    if (!place && row.place) { set.left = row.place; set.leftAt = when; }
  }
  return set;
}

// The one-tap setup link for the OwnTracks app (owntracks:///config?inline=<base64 JSON>).
function setupFor(who, row, state, host) {
  const key = phoneKey(who, row && row.gen);
  const url = 'https://' + host + '/api/where';
  const cfg = {
    _type: 'configuration', mode: 3, url, auth: true, username: who, password: key,
    deviceId: 'phone', tid: TIDS[who], monitoring: 1,
    waypoints: places(state).map((p, i) => ({ _type: 'waypoint', desc: p.name, lat: p.lat, lon: p.lon, rad: Math.round(p.r), tst: 1700000000 + i })),
  };
  const b64 = Buffer.from(JSON.stringify(cfg)).toString('base64');
  return { url, user: who, key, tid: TIDS[who], link: 'owntracks:///config?inline=' + encodeURIComponent(b64) };
}

module.exports = { TIDS, STALE_MS, yes, phoneKey, newGen, rowFor, places, placeAt, dist, whereView, update, setupFor };
