// Looks up a product barcode (UPC/EAN) in the free Open Food Facts family of databases and returns its name.
// Nothing is saved here: the app remembers barcodes once Christina or Danny confirms the name.
const S = require('../lib/server');

// Food first, then pet food, then household products (soap, paper towels...).
const DBS = ['world.openfoodfacts.org', 'world.openpetfoodfacts.org', 'world.openproductsfacts.org'];
const FIELDS = 'product_name,product_name_en,generic_name_en,generic_name,brands,quantity,categories_tags';
const UA = 'OurNest/1.0 (household pantry app)';

async function look(host, code) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(`https://${host}/api/v2/product/${code}.json?fields=${FIELDS}`, { headers: { 'User-Agent': UA }, signal: ctl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    const p = j && j.status === 1 && j.product;
    if (!p) return null;
    const name = String(p.product_name_en || p.product_name || p.generic_name_en || p.generic_name || '').trim();
    if (!name) return null;
    return {
      name: name.slice(0, 120),
      brand: String(p.brands || '').split(',')[0].trim().slice(0, 60),
      size: String(p.quantity || '').trim().slice(0, 40),
      tags: (Array.isArray(p.categories_tags) ? p.categories_tags : []).slice(0, 30).map((x) => String(x).slice(0, 60)),
      pet: host.indexOf('petfood') > -1,
      home: host.indexOf('products') > -1,
    };
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

module.exports = async (req, res) => {
  S.noStore(res);
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  if (!S.signedIn(req)) return res.status(401).json({ error: 'signed out' });
  const code = String(req.query.code || '').replace(/\D/g, '');
  if (code.length < 6 || code.length > 14) return res.status(400).json({ error: 'That barcode did not come through.' });
  // UPC-A (12 digits) is the same product as EAN-13 with a leading 0, and databases store either.
  const tries = code.length === 12 ? [code, '0' + code] : code.length === 13 && code[0] === '0' ? [code, code.slice(1)] : [code];
  const asks = [];
  DBS.forEach((host) => tries.forEach((c) => asks.push(look(host, c))));
  const found = (await Promise.all(asks)).filter(Boolean)[0] || null;
  res.status(200).json({ result: found });
};
