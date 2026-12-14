// Where each phone's OwnTracks app sends its spot (HTTP mode). Each person has their own phone password
// (shown only to them on the "Where we are" screen), sent as a normal sign-in header over HTTPS.
// Nothing is saved unless that person turned sharing on and has not paused it.
const S = require('../lib/server');
const W = require('../lib/where');

const tries = new Map(); // light brake on guessing, per server instance
function tooMany(ip) {
  const now = Date.now(), t = (tries.get(ip) || []).filter((x) => now - x < 15 * 60e3);
  tries.set(ip, t);
  return t.length >= 60; // a phone retries its whole queue, so leave room
}

function basic(req) {
  const m = String(req.headers.authorization || '').match(/^Basic\s+([A-Za-z0-9+/=]+)$/i);
  if (!m) return null;
  const s = Buffer.from(m[1], 'base64').toString('utf8'), i = s.indexOf(':');
  return i > 0 ? { user: s.slice(0, i).trim().toLowerCase(), pass: s.slice(i + 1) } : null;
}

module.exports = async (req, res) => {
  S.noStore(res);
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') { res.statusCode = 405; return res.end('[]'); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (tooMany(ip)) { res.statusCode = 429; return res.end('[]'); }
  const cred = basic(req);
  const who = cred && W.TIDS[cred.user] ? cred.user : '';
  try {
    if (!who) { console.log('where: refused, user name', cred ? JSON.stringify(cred.user.slice(0, 20)) : '(no sign-in sent)'); throw Object.assign(new Error('no'), { code: 401 }); }
    const state = await S.rpc('nest_state');
    const row = W.rowFor(state, who);
    // Phones love to capitalize the first letter or add a space, so case and spaces don't count.
    const norm = (x) => String(x || '').replace(/\s+/g, '').toLowerCase();
    const why = !row ? 'no row' : !W.yes(row.on) ? 'sharing off' : !S.safeEqual(norm(cred.pass), norm(W.phoneKey(who, row.gen))) ? 'wrong password' : '';
    if (why) { console.log('where: refused', who, why, 'len', String(cred.pass || '').length); throw Object.assign(new Error('no'), { code: 401 }); }
    if (W.yes(row.paused)) { res.statusCode = 200; return res.end('[]'); } // paused: politely ignored, nothing kept
    let msg = req.body;
    if (typeof msg === 'string') { try { msg = JSON.parse(msg); } catch (e) { msg = null; } }
    const set = W.update(row, msg, W.places(state));
    console.log('where: ok', who, msg && msg._type, set ? 'saved' : 'skipped');
    if (set) {
      const ops = Object.keys(set).map((col) => ({ t: 'set', tab: 'Where', key: who, col, value: set[col] }));
      await S.rpc('nest_apply', { p_ops: ops });
    }
    res.statusCode = 200;
    res.end('[]');
  } catch (e) {
    if (e && e.code === 401) {
      (tries.get(ip) || tries.set(ip, []).get(ip)).push(Date.now());
      res.statusCode = 401;
      res.setHeader('WWW-Authenticate', 'Basic realm="Our Nest"');
      return res.end('[]');
    }
    console.error(e);
    res.statusCode = 502; // OwnTracks keeps the message and tries again later
    res.end('[]');
  }
};
