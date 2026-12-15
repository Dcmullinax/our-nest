// TV photos, kept in the database. Signed-in only.
//   GET    /api/photo?id=ID[&s=t]  the photo (s=t: small preview for the Photos screen)
//   GET    /api/photo?drive=ID     an old photo from the Drive folder, so a phone can bring it over once
//   POST   /api/photo              {img, thumb, w, h, src?}  JPEGs as base64, already shrunk on the phone
//   DELETE /api/photo?id=ID
const crypto = require('crypto');
const S = require('../lib/server');

function jpeg(b64, max) {
  const s = String(b64 || '').replace(/^data:image\/jpeg;base64,/, '');
  if (!s || s.length > max * 1.37 || !/^[A-Za-z0-9+/=]+$/.test(s)) return null;
  const buf = Buffer.from(s, 'base64');
  // Must really be a JPEG (starts FF D8 FF), so nothing else can be stored and served back.
  if (buf.length < 100 || buf.length > max || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
  return buf.toString('base64');
}

function send(res, p, maxAge) {
  res.setHeader('Content-Type', /^image\/(jpeg|png|gif|webp)$/.test(p.type) ? p.type : 'image/jpeg');
  res.setHeader('Cache-Control', 'private, max-age=' + maxAge);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(p.buf);
}

module.exports = async (req, res) => {
  const me = S.signedIn(req);
  if (!me) { res.statusCode = 401; return res.end(); }
  try {
    if (req.method === 'GET') {
      if (req.query.drive) {
        const p = await S.driveBytes(String(req.query.drive));
        if (!p) { res.statusCode = 404; return res.end(); }
        return send(res, p, 3600);
      }
      const id = String(req.query.id || '');
      if (id.startsWith('fr_')) { // a friend's photo from Vandalize (it disappears there after 7 days)
        const f = await S.friendPhoto(id.slice(3));
        if (!f) { res.statusCode = 404; return res.end(); }
        return send(res, f, 86400);
      }
      const p = await S.photoBytes(id, req.query.s === 't');
      if (!p) { res.statusCode = 404; return res.end(); }
      return send(res, p, 31536000); // a photo never changes under the same id
    }
    S.noStore(res);
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const img = jpeg(b.img, 1900000), thumb = jpeg(b.thumb, 190000);
      if (!img || !thumb) return res.status(400).json({ error: 'That photo could not be read. Try another one.' });
      const src = /^[A-Za-z0-9_-]{10,100}$/.test(String(b.src || '')) ? String(b.src) : '';
      const id = Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
      const r = await S.photoAdd({
        p_id: id, p_img: img, p_thumb: thumb,
        p_w: Math.max(0, Math.min(20000, parseInt(b.w, 10) || 0)), p_h: Math.max(0, Math.min(20000, parseInt(b.h, 10) || 0)),
        p_by: me.who || '', p_src: src,
      });
      return res.status(200).json({ ok: true, id: r && r.id });
    }
    if (req.method === 'DELETE') {
      const id = String(req.query.id || '');
      if (!/^[a-z0-9]{6,40}$/.test(id)) return res.status(400).json({ error: 'bad id' });
      await S.photoDel(id);
      return res.status(200).json({ ok: true });
    }
    res.statusCode = 405;
    res.end();
  } catch (e) {
    console.error(e);
    const full = /photo limit/.test(String(e && e.message));
    res.statusCode = full ? 409 : 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: full ? 'The photo album is full (500 photos). Remove a few first.' : 'Could not reach the database' }));
  }
};
