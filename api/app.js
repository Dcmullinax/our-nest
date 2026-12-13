// Serves the app page with the current data built in (like the old doGet). Signed-in only.
const S = require('../lib/server');
const { APP_HTML } = require('../lib/page');

module.exports = async (req, res) => {
  S.noStore(res);
  const me = S.signedIn(req);
  if (!me) { res.writeHead(302, { Location: '/login' }); return res.end(); }
  S.setSession(res, me.who); // renew the 400-day sign-in on every visit
  let state;
  try { state = await S.fullState(null, me.who); } catch (e) { console.error(e); state = { error: 'Could not reach the database' }; }
  const view = String(req.query.view || '').replace(/[^a-z]/g, '');
  const html = APP_HTML
    .replace('__BOOT__', () => JSON.stringify(state).replace(/</g, '\\u003c'))
    .replace('__VIEW__', () => JSON.stringify(view));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(html);
};
