# Builds lib/page.js from src/app.src.html (the Apps Script page) + src/data-view.js.
import json, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'src/app.src.html').read_text()
data = (root / 'src/data-view.js').read_text()
season = (root / 'src/season.js').read_text()
receipt = (root / 'src/receipt.js').read_text()
freezer = (root / 'src/freezer.js').read_text()
freezer = (root / 'src/freezer.js').read_text()

def rep(old, new, count=1):
    global html
    n = html.count(old)
    if n != count:
        sys.exit(f'expected {count} of {old[:60]!r}, found {n}')
    html = html.replace(old, new)

SHIM = """<script>
/* Stands in for Apps Script's google.script.run: same calls, now to this site's /api/rpc. */
(function(){
function call(fn,arg){return fetch('/api/rpc',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({fn:fn,arg:arg})}).then(function(r){if(r.status===401){location.href='/login';throw new Error('Signed out')}if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(j){return j.result})}
function mk(ok,bad){return {
  withSuccessHandler:function(f){return mk(f,bad)},
  withFailureHandler:function(f){return mk(ok,f)},
  getState:function(){call('getState').then(ok,bad)},
  applyOps:function(ops){call('applyOps',ops).then(ok,bad)},
  getPhoto:function(id){ok&&ok('/api/photo?id='+encodeURIComponent(id))}
}}
window.google={script:{run:mk(null,null)}};
window.nestCall=call;
})();
</script>
"""

rep('<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    '<meta name="theme-color" content="#E4EDFF">\n'
    '<link rel="icon" href="/favicon-32.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n'
    '<link rel="manifest" href="/manifest.webmanifest">\n'
    '<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n'
    '<meta name="apple-mobile-web-app-title" content="Our Nest">\n<meta name="apple-mobile-web-app-status-bar-style" content="default">')
rep('<script>\n(function(){', SHIM + '<script>\n(function(){')
rep('var BOOT=<?!= boot ?>, START_VIEW=<?!= view ?>;', 'var BOOT=__BOOT__, START_VIEW=__VIEW__, LAST={};')
rep("/* ---------- state (filled from the Google Sheet) ---------- */", "/* ---------- state (filled from the database) ---------- */")
rep("toast('Could not read the Sheet'+(S&&S.error?': '+S.error:''));return}", "toast('Could not load your data'+(S&&S.error?': '+S.error:'')+'. Pull down to try again.');return}\n  LAST=S;")
rep("Open your app link with ?view=tv at the end on the Fire TV.", "On the Fire TV, open the Silk browser and go to '+h(location.host)+'/tv (sign in once).")
rep('<button data-act="tab" data-t="tv">Preview the TV screen</button></div></div>',
    '<button data-act="tab" data-t="tv">Preview the TV screen</button><button data-act="tab" data-t="data">Import and backup</button></div></div>')
rep("var ui={tab:'today',", "var ui={dkind:'groceries',dloc:'Freezer',dfull:false,dimp:null,dmsg:'',tab:'today',")
rep("/* TV rotation and clock */", data + "\n" + season + "\n" + receipt + "\n" + freezer + "\n/* TV rotation and clock */")
rep("return '<h2>Groceries</h2><div class=", "return '<h2>Groceries</h2>'+receiptCard()+'<div class=")
rep("@media (prefers-reduced-motion:reduce){.deco .p{display:none}}\n</style>",
    "@media (prefers-reduced-motion:reduce){.deco .p{display:none}}\n"
    ".filebtn{display:inline-flex;align-items:center;gap:8px;cursor:pointer;border:1px solid var(--accent);background:var(--accent);color:var(--accent-ink);font-weight:600;border-radius:99px;padding:10px 18px;min-height:44px}"
    ".filebtn:focus-within{outline:2px solid var(--accent);outline-offset:2px}.filebtn.off{opacity:.55;pointer-events:none}"
    ".rcrow{display:block;padding:12px 0}.rctop{display:flex;gap:10px;align-items:center}.rctop .rcname{flex:1;min-width:0}"
    ".rcmeta{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:4px 0 8px}.rcmeta small{color:var(--muted);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
    ".rcprice{display:flex;align-items:center;gap:2px;color:var(--muted);font-size:14px;flex:none}.rcprice input{width:72px;min-height:34px;border:1px solid var(--line);border-radius:10px;padding:4px 8px;background:var(--surface);font-size:15px}"
    ".rcpick{gap:6px}.rcpick .chip{min-height:36px;padding:6px 11px;font-size:13.5px}.rcnote{margin-top:6px;font-size:13.5px;color:var(--muted)}.rcnote .tag{margin-left:4px}"
    ".rchead{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px}.rchead label{display:flex;flex-direction:column;gap:3px;font:500 12px var(--f-mono);color:var(--muted)}.rchead .full{grid-column:1/-1}.rchead input{min-height:40px;border:1px solid var(--line);border-radius:10px;padding:6px 10px;background:var(--surface);color:var(--ink);font:500 16px var(--f-body);width:100%;box-sizing:border-box}"
    ".rcrow .rcname{width:100%;border:1px solid var(--line);border-radius:10px;padding:6px 10px;min-height:40px;background:var(--surface);font-weight:600}"
    ""
    ".rcbar{position:sticky;bottom:calc(88px + env(safe-area-inset-bottom));z-index:3;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px 8px;margin:12px -8px 0;padding:10px 12px;background:var(--surface);border:1px solid var(--line);border-radius:22px;box-shadow:0 6px 20px rgba(23,40,74,.14)}.rcbar .rcsum{flex:1 0 100%;font-size:13px;color:var(--muted)}.rcbar button{flex:none}"
    ".rcrow.done .rcname{text-decoration:line-through;opacity:.6}.rcard .chips{align-items:center}\n</style>")

out = 'module.exports = { APP_HTML: ' + json.dumps(html) + ' };\n'
(root / 'lib/page.js').write_text(out)
print('built', len(out))
