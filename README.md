# Our Nest

Home app for Christina and Danny: groceries, pantry, recipes, dinners, chores, dates, TV dashboard.

- Hosting: Vercel (plain Node functions in `api/`, static icons in `public/`).
- Database: Supabase, schema `nest` (not exposed to the API). Row-level security is on with no policies;
  the site reads and writes only through two database functions that require a secret server token.
- Sign-in: Danny uses the house password (`APP_PASSWORD`), Christina her own (`CHRISTINA_PASSWORD`). The password says who you are.
  A signed cookie keeps each phone signed in. Old shared sign-ins still work and are asked once who is using the phone.
- Notes: a `Messages` tab, changed only through `/api/rpc` sendMessage and seenMessages. Each person gets only their own notes; the TV only sees who has an unseen one.
- TV: `/tv` on the Fire TV's Silk browser.
- Receipts: Shop has "Scan a receipt". The phone shrinks the photo and sends it to `/api/receipt`, which reads it with Claude through Vercel AI Gateway and returns items only.
  Nothing is saved until the review screen is confirmed; then pantry counts go up, matching list items are ticked, and a `Receipts` row (date, store, total, items) is kept for spend tracking.
- Photos: the Drive folder stays private. The server asks the owner's Apps Script for photos with a key.

## Settings (Vercel environment variables)
SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, NEST_API_TOKEN, COOKIE_SECRET, APP_PASSWORD, CHRISTINA_PASSWORD, PHOTO_SCRIPT_URL, PHOTO_SCRIPT_KEY, AI_GATEWAY_API_KEY (receipt reader, via Vercel AI Gateway; falls back to the project's OIDC token).
No secret is ever sent to the browser.

## Editing the page
Edit `src/app.src.html`, `src/data-view.js`, `src/season.js` or `src/receipt.js`, then run `python3 src/build.py` to rebuild `lib/page.js`.
