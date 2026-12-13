// The app's one data endpoint: {fn:'getState'} or {fn:'applyOps', arg:[...ops]},
// plus notes between Christina and Danny: sendMessage {text}, seenMessages {ids}, and iam {who} (see below).
const crypto = require('crypto');
const S = require('../lib/server');

const OTHER = { danny: 'christina', christina: 'danny' };

module.exports = async (req, res) => {
  S.noStore(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const me = S.signedIn(req);
  if (!me) return res.status(401).json({ error: 'signed out' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const arg = body.arg;
    let base = null, who = me.who;
    if (body.fn === 'applyOps') {
      if (!Array.isArray(arg) || arg.length > 2000) return res.status(400).json({ error: 'bad ops' });
      // Notes only change through sendMessage / seenMessages, so nobody can read or fake someone else's.
      if (arg.some((o) => !o || o.tab === 'Messages')) return res.status(400).json({ error: 'bad ops' });
      base = await S.rpc('nest_apply', { p_ops: arg });
    } else if (body.fn === 'sendMessage') {
      if (!who) return res.status(403).json({ error: 'Pick who you are first' });
      const text = String((arg && arg.text) || '').trim().slice(0, 500);
      if (!text) return res.status(400).json({ error: 'empty note' });
      const row = { id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), from: who, to: OTHER[who], text, sent: new Date().toISOString(), seen: '' };
      // Tidy up: notes seen more than a day ago are deleted for good.
      const old = ((await S.rpc('nest_state')).Messages || []).filter((m) => S.noteGone(m)).slice(0, 200)
        .map((m) => ({ t: 'del', tab: 'Messages', key: m.id }));
      base = await S.rpc('nest_apply', { p_ops: old.concat([{ t: 'upsert', tab: 'Messages', row }]) });
    } else if (body.fn === 'seenMessages') {
      if (!who) return res.status(403).json({ error: 'Pick who you are first' });
      const ids = new Set((Array.isArray(arg && arg.ids) ? arg.ids : []).map(String).slice(0, 50));
      const all = (await S.rpc('nest_state')).Messages || [];
      const when = new Date().toISOString();
      const ops = all.filter((m) => ids.has(m.id) && m.to === who && !m.seen)
        .map((m) => ({ t: 'set', tab: 'Messages', key: m.id, col: 'seen', value: when }));
      if (ops.length) base = await S.rpc('nest_apply', { p_ops: ops });
    } else if (body.fn === 'iam') {
      // A phone still on the old shared sign-in already proved it knows the house password, which is Danny's.
      // So it may become Danny's with one tap. Becoming Christina's needs her password on the sign-in page.
      if (me.who || (arg && arg.who) !== 'danny') return res.status(403).json({ error: 'not allowed' });
      who = 'danny';
      S.setSession(res, who);
    } else if (body.fn !== 'getState') {
      return res.status(400).json({ error: 'unknown call' });
    }
    res.status(200).json({ result: await S.fullState(base, who) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not reach the database' });
  }
};
