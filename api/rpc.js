// The app's one data endpoint: {fn:'getState'} or {fn:'applyOps', arg:[...ops]},
// plus notes between Christina and Danny: sendMessage {text}, seenMessages {ids}, and iam {who} (see below).
const crypto = require('crypto');
const S = require('../lib/server');
const W = require('../lib/where');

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
      // Notes only change through sendMessage / seenMessages, and each person's sharing only through where* calls,
      // so nobody can read or fake someone else's.
      if (arg.some((o) => !o || o.tab === 'Messages' || o.tab === 'Where')) return res.status(400).json({ error: 'bad ops' });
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
    } else if (/^where/.test(body.fn)) {
      // "Where we are": each person controls only their own sharing.
      if (!who) return res.status(403).json({ error: 'Pick who you are first' });
      const state = await S.rpc('nest_state');
      const row = W.rowFor(state, who);
      const set = (o) => Object.keys(o).map((col) => ({ t: 'set', tab: 'Where', key: who, col, value: o[col] }));
      const wipe = { place: '', since: '', at: '', batt: '', lat: '', lon: '', acc: '', left: '', leftAt: '' };
      let ops = [];
      if (body.fn === 'whereOn') {
        const on = !!(arg && arg.on);
        if (!row) ops = on ? [{ t: 'upsert', tab: 'Where', row: { who, on: 'yes', gen: W.newGen() } }] : [];
        else ops = set(Object.assign({ on: on ? 'yes' : '', paused: '' }, on ? {} : wipe)); // turning off forgets the last spot
      } else if (body.fn === 'wherePause') {
        if (row) ops = set(Object.assign({ paused: arg && arg.paused ? 'yes' : '' }, wipe)); // a pause starts clean, nothing old shows
      } else if (body.fn === 'whereNewKey') {
        if (row) ops = set({ gen: W.newGen() });
      } else if (body.fn !== 'whereSetup') {
        return res.status(400).json({ error: 'unknown call' });
      }
      base = ops.length ? await S.rpc('nest_apply', { p_ops: ops }) : state;
      const mine = W.rowFor(base, who); // read before fullState, which trims the Where rows for the page
      const setup = mine && W.yes(mine.on) ? W.setupFor(who, mine, base, String(req.headers['x-forwarded-host'] || req.headers.host || '').replace(/[^A-Za-z0-9.:-]/g, '') || 'mullinaxnest.vercel.app') : null;
      const out = await S.fullState(base, who);
      // Only the person themselves ever sees their phone password, and only on this screen.
      if (setup) out.whereSetup = setup;
      return res.status(200).json({ result: out });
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
