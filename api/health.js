// Quick check that the site can reach the database. Shows no household data.
const S = require('../lib/server');
module.exports = async (req, res) => {
  S.noStore(res);
  try { const s = await S.rpc('nest_state'); res.status(200).json({ ok: !!(s && s.Pantry) }); }
  catch (e) { console.error(e); res.status(500).json({ ok: false }); }
};
