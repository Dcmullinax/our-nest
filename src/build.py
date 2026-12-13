# Builds lib/page.js from src/app.src.html (the Apps Script page) + src/data-view.js.
import json, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'src/app.src.html').read_text()
data = (root / 'src/data-view.js').read_text()
season = (root / 'src/season.js').read_text()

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
rep("/* TV rotation and clock */", data + "\n" + season + "\n/* TV rotation and clock */")

out = 'module.exports = { APP_HTML: ' + json.dumps(html) + ' };\n'
(root / 'lib/page.js').write_text(out)
print('built', len(out))
