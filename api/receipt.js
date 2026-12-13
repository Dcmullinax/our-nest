// Reads a photo of a grocery receipt with Claude and returns the items for the review screen.
// Nothing is saved here: the app shows what was found, and only what Christina or Danny confirms is saved.
// Calls the Claude API directly with ANTHROPIC_API_KEY from the Vercel environment (an Anthropic Console key).
const Anthropic = require('@anthropic-ai/sdk');
const S = require('../lib/server');

const WHERE = ['Staples', 'Pantry', 'Fridge', 'Freezer', 'Pets & home'];
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_B64 = 4 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB; the app shrinks photos well below this

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['readable', 'store', 'date', 'total', 'items'],
  properties: {
    readable: { type: 'boolean', description: 'false if this is not a receipt or is too blurry to read' },
    store: { type: 'string', description: 'Store name as people say it, e.g. Aldi, Ingles, Costco, Walmart' },
    date: { type: 'string', description: 'Purchase date as YYYY-MM-DD, or empty if not printed' },
    total: { type: 'number', description: 'Amount paid including tax, or 0 if not readable' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'name', 'qty', 'price', 'track', 'where'],
        properties: {
          text: { type: 'string', description: 'The line as printed on the receipt' },
          name: { type: 'string', description: 'Plain everyday name. If it is one of the known pantry items, use that exact name.' },
          qty: { type: 'integer', description: 'How many units or packages. 1 for things sold by weight.' },
          price: { type: 'number', description: 'Price paid for this line after any discount on it' },
          track: { type: 'boolean', description: 'true only for things used up and restocked regularly: food, drinks, pet food and treats, paper towels, soap, cleaning supplies. false for things bought now and then and kept, like a pet warmer, clothes, a toy, a tool, decor, a gift card, or a bag fee' },
          where: { type: 'string', enum: WHERE, description: 'Where it is kept at home' },
        },
      },
    },
  },
};

// Light brake on runaway scans (each one costs money): at most 20 an hour per server instance.
// A real household scans a few receipts a week, so this never gets in the way.
const scans = [];
function tooManyScans() {
  const now = Date.now();
  while (scans.length && now - scans[0] > 60 * 60e3) scans.shift();
  if (scans.length >= 20) return true;
  scans.push(now);
  return false;
}

function clean(list, n) {
  return (Array.isArray(list) ? list : []).map((x) => String(x || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 80)).filter(Boolean).slice(0, n);
}

module.exports = async (req, res) => {
  S.noStore(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!S.signedIn(req)) return res.status(401).json({ error: 'signed out' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: 'The receipt reader is not set up yet.' });
  if (tooManyScans()) return res.status(429).json({ error: 'That is a lot of receipts at once. Try again in an hour.' });

  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {}); } catch (e) { body = {}; }
  const data = String(body.image || '');
  const type = TYPES.indexOf(body.type) > -1 ? body.type : '';
  if (!type || !data || data.length > MAX_B64 || !/^[A-Za-z0-9+/=]+$/.test(data)) {
    return res.status(400).json({ error: 'That photo did not come through. Try again.' });
  }
  const pantry = clean(body.pantry, 400);
  const listed = clean(body.list, 100);
  const stores = clean(body.stores, 10);

  const prompt =
    'This is a photo of a grocery receipt for a household app. Read every item line.\n' +
    '- Skip subtotal, tax, payment, change, savings summary, and loyalty lines. Fold a coupon or discount into the item it applies to.\n' +
    '- Receipts abbreviate (e.g. "GV CHKN THGH BNLS" is boneless chicken thighs). Give each item a plain everyday name.\n' +
    '- If an item is one of the known pantry items below, use that exact name so the app can match it. Otherwise give a short new name, capitalized like "Greek yogurt".\n' +
    '- If the same thing appears on several lines, combine them into one item with the total quantity and price.\n' +
    '- Set readable to false and items to [] if this is not a receipt or you cannot read it.\n\n' +
    'Known pantry items: ' + (pantry.join('; ') || '(none yet)') + '\n' +
    'On the shopping list right now: ' + (listed.join('; ') || '(nothing)') + '\n' +
    'Stores they usually use: ' + (stores.join(', ') || 'any') + '. If it is one of these, use that spelling.';

  try {
    const client = new Anthropic();
    const msg = await client.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: type, data } },
          { type: 'text', text: prompt },
        ],
      }],
    });
    if (msg.stop_reason === 'refusal') return res.status(422).json({ error: 'Could not read that receipt. Try another photo.' });
    if (msg.stop_reason === 'max_tokens') return res.status(422).json({ error: 'That receipt was too long to read in one go. Try a photo of half of it.' });
    const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    const out = JSON.parse(text);
    if (!out.readable || !Array.isArray(out.items) || !out.items.length) {
      return res.status(422).json({ error: 'Could not find any items. Try a clearer photo, flat and in good light.' });
    }
    res.status(200).json({ result: out });
  } catch (e) {
    console.error(e);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return res.status(503).json({ error: 'The receipt reader key is not working. Check ANTHROPIC_API_KEY in Vercel.' });
    if (e instanceof Anthropic.RateLimitError) return res.status(503).json({ error: 'The receipt reader is busy. Try again in a minute.' });
    if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) return res.status(503).json({ error: 'The receipt reader is out of credit. Add some at console.anthropic.com, under Billing.' });
    res.status(500).json({ error: 'Could not read that receipt. Try again.' });
  }
};
