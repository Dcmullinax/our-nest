// Sends the morning phone alerts. Called every hour by a schedule in Supabase (pg_cron + pg_net);
// it only sends at the chosen hour in Loudon (Settings.pushHour, default 7) and once a day.
const S = require('../lib/server');
const P = require('../lib/push');

module.exports = async (req, res) => {
  S.noStore(res);
  const want = process.env.PUSH_CRON_SECRET || '';
  const got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!want || !S.safeEqual(got, want)) return res.status(401).json({ error: 'not allowed' });
  try {
    res.status(200).json(await P.morning(req.query.force === '1'));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'failed' });
  }
};
