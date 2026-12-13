// The app's one data endpoint: {fn:'getState'} or {fn:'applyOps', arg:[...ops]}.
const S = require('../lib/server');

module.exports = async (req, res) => {
  S.noStore(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!S.signedIn(req)) return res.status(401).json({ error: 'signed out' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    let base = null;
    if (body.fn === 'applyOps') {
      if (!Array.isArray(body.arg) || body.arg.length > 2000) return res.status(400).json({ error: 'bad ops' });
      base = await S.rpc('nest_apply', { p_ops: body.arg });
    } else if (body.fn !== 'getState') {
      return res.status(400).json({ error: 'unknown call' });
    }
    res.status(200).json({ result: await S.fullState(base) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not reach the database' });
  }
};
