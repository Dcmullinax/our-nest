// Sign-in: the password says who you are (Danny: the house password; Christina: her own).
// One correct entry keeps the phone signed in (cookie renews on each visit).
const S = require('../lib/server');

const tries = new Map(); // light brake on guessing, per server instance
function tooMany(ip) {
  const now = Date.now(), t = (tries.get(ip) || []).filter((x) => now - x < 15 * 60e3);
  tries.set(ip, t);
  return t.length >= 10;
}

function page(msg, sw) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Our Nest</title><meta name="theme-color" content="#1D5FD6">
<link rel="icon" href="/favicon-32.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Our Nest">
<style>
:root{--bg:#F2F6FC;--card:#fff;--ink:#0D1F3A;--muted:#566B88;--line:#D3DFEE;--accent:#1D5FD6;--bad:#B3261E}
@media (prefers-color-scheme:dark){:root{--bg:#08121F;--card:#0F2038;--ink:#E7EFFB;--muted:#93A8C6;--line:#1F3858;--accent:#5C9DFF;--bad:#FF8A80}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);color:var(--ink);font:400 17px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;padding:24px}
.card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;text-align:center}
img{width:96px;height:96px;border-radius:22px}h1{font:600 24px/1.2 ui-monospace,'IBM Plex Mono',monospace;margin:12px 0 4px}
p{color:var(--muted);margin:0 0 18px}input{width:100%;font-size:18px;padding:14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
button{margin-top:12px;width:100%;font:600 18px system-ui,sans-serif;padding:14px;border:0;border-radius:12px;background:var(--accent);color:#fff}
.err{color:var(--bad);margin:10px 0 0}
</style></head><body><form class="card" method="post" action="/login">
<img src="/icon-192.png" alt=""><h1>Our Nest</h1><p>${sw ? 'Enter your own password. This phone stays signed in as you.' : 'Enter your password once. This phone stays signed in.'}</p>
<input type="password" name="password" autocomplete="current-password" aria-label="Password" placeholder="Your password" required autofocus>
<button>Come on in</button>${msg ? `<p class="err" role="alert">${msg}</p>` : ''}</form></body></html>`;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Frame-Options', 'DENY');
  if (req.method === 'POST') {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
    if (tooMany(ip)) return res.status(429).send(page('Too many tries. Wait 15 minutes.'));
    const body = req.body || {};
    const who = S.passwordWho(body.password);
    if (who) {
      S.setSession(res, who);
      res.writeHead(303, { Location: '/' });
      return res.end();
    }
    tries.get(ip).push(Date.now());
    return res.status(401).send(page('That password is not right. Try again.'));
  }
  const sw = req.query && req.query.switch === '1';
  if (!sw && S.signedIn(req)) { res.writeHead(302, { Location: '/' }); return res.end(); }
  res.status(200).send(page('', sw));
};
