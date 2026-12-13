// Streams one TV photo from the private Drive folder to a signed-in browser.
const S = require('../lib/server');

module.exports = async (req, res) => {
  if (!S.signedIn(req)) { res.statusCode = 401; return res.end(); }
  try {
    const p = await S.photoBytes(String(req.query.id || ''));
    if (!p) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', /^image\//.test(p.type) ? p.type : 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(p.buf);
  } catch (e) {
    console.error(e);
    res.statusCode = 502;
    res.end();
  }
};
