# Builds lib/page.js from src/app.src.html (the Apps Script page) + src/data-view.js.
import json, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'src/app.src.html').read_text()
data = (root / 'src/data-view.js').read_text()
season = (root / 'src/season.js').read_text()
receipt = (root / 'src/receipt.js').read_text()
barcode = (root / 'src/barcode.js').read_text()
photos = (root / 'src/photos.js').read_text()
freezer = (root / 'src/freezer.js').read_text()
where = (root / 'src/where.js').read_text()
budget = (root / 'src/budget.js').read_text()
projects = (root / 'src/projects.js').read_text()
recpick = (root / 'src/recpick.js').read_text()
reccat = (root / 'src/reccat.js').read_text()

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
rep("/* TV rotation and clock */", data + "\n" + season + "\n" + receipt + "\n" + barcode + "\n" + photos + "\n" + freezer + "\n" + where + "\n" + budget + "\n" + projects + "\n" + recpick + "\n" + reccat + "\n/* TV rotation and clock */")
rep("\n  LAST=S;", "\n  LAST=S;nestVersion(S);")
rep("return '<h2>Groceries</h2><div class=", "return '<h2>Groceries</h2>'+receiptCard()+'<div class=")
rep("Tap a section to open it. Tap an item\\'s name to switch between a count and Full / Low / Out, change when it warns you, or move it.</p>",
    "Tap a section to open it. Tap an item\\'s name to switch between a count and Full / Low / Out, change when it warns you, or move it.</p>"
    "<div class=\"card bccard\"><button class=\"primary bcbtn\" data-act=\"bcopen\">📷 Scan a barcode</button><p class=\"muted\">Point the camera at anything you bought or used up. It remembers each product after the first time.</p></div>")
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
    ".rcrow.done .rcname{text-decoration:line-through;opacity:.6}.rcard .chips{align-items:center}"
    ".phgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}"
    ".ph{position:relative;margin:0;aspect-ratio:1;border-radius:14px;overflow:hidden;background:var(--line)}"
    ".ph img{width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block}"
    ".ph button.x{position:absolute;top:4px;right:4px;min-width:36px;min-height:36px;background:rgba(0,0,0,.55);color:#fff;font-size:20px}"
    ".ph figcaption{position:absolute;left:6px;bottom:6px;font-size:11px;color:#fff;background:rgba(0,0,0,.45);border-radius:99px;padding:1px 7px}"
    ".ph.ask img{opacity:.45}.phask{position:absolute;inset:0;display:flex;flex-direction:column;gap:6px;align-items:center;justify-content:center}"
    ".phask button{min-width:84px}.phask .danger{background:#C2362B;border-color:#C2362B;color:#fff}"
    ".rcnamebtn{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-height:52px;background:var(--surface);color:var(--ink);font:700 18px/1.25 var(--f-body);cursor:pointer}.rcnamebtn .rcn{flex:1;min-width:0}.rcnamebtn .rcpen{color:var(--accent);font-size:18px;flex:none}.rcnamebtn:disabled{opacity:.6;text-decoration:line-through}.rcrow.guess .rcnamebtn{border-color:var(--low-bg);background:var(--warn-soft)}.rcctl{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 8px}.np{border:2px solid var(--accent);border-radius:14px;padding:10px;background:var(--accent-soft)}.npin{display:flex;gap:6px;align-items:center}.npinput{flex:1;min-width:0;min-height:52px;border:1px solid var(--line);border-radius:12px;padding:8px 12px;background:var(--surface);color:var(--ink);font:700 19px var(--f-body)}.npx{min-width:48px;min-height:52px;border-radius:12px;font-size:24px;line-height:1;padding:0}.npsug{margin-top:10px;gap:8px}.npsug .chip{min-height:44px;font-size:15.5px;padding:8px 14px}.npl{width:100%;font-size:13px;color:var(--muted)}.npacts{display:flex;justify-content:flex-end;margin-top:10px}.npacts button{min-height:46px;padding:8px 22px}.bccard{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.bccard p{margin:0;flex:1;min-width:180px;font-size:14px}.bcbtn{min-height:52px;font-size:17px;padding:10px 20px;border-radius:99px}.bc{position:fixed;inset:0;z-index:30;background:#0B1226;display:flex;flex-direction:column}.bc video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .2s}.bc.live video{opacity:1}.bcframe{position:absolute;left:50%;top:32%;width:min(78vw,340px);height:min(36vw,160px);transform:translate(-50%,-50%);border-radius:18px;box-shadow:0 0 0 200vmax rgba(8,14,32,.45);pointer-events:none;display:none}.bc.live .bcframe{display:block}.bcframe i{position:absolute;inset:0;border:3px solid #fff;border-radius:18px;opacity:.9}.bcframe::after{content:"";position:absolute;left:10%;right:10%;top:50%;height:2px;background:#FF6B5E;opacity:.85}.bctop{position:relative;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top) + 10px) 14px 10px}.bcclose{width:48px;height:48px;border-radius:99px;font-size:28px;line-height:1;padding:0;background:rgba(255,255,255,.92);color:#17284A;border:0}.bcmode{background:rgba(255,255,255,.92);border-radius:99px;padding:4px}.bcmode button{border-radius:99px;border:0;background:transparent;color:#17284A;font-weight:700;min-height:42px;padding:4px 16px}.bcsheet{position:relative;margin-top:auto;background:var(--surface);color:var(--ink);border-radius:22px 22px 0 0;padding:18px 16px calc(env(safe-area-inset-bottom) + 18px);max-height:72vh;overflow-y:auto}.bcmsg{margin:0 0 8px;font:600 17px var(--f-body)}.bcsub{margin:8px 0 10px;color:var(--muted);font-size:14px}.bctally{margin:0 0 6px;color:var(--good);font-weight:700}.bcgo{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px}.bcsave{flex:1;min-height:56px;font-size:18px;border-radius:99px}.bclink{display:block;margin:12px auto 0;background:none;border:0;color:var(--accent);font-weight:700;min-height:44px;text-decoration:underline}.bcalt{margin:0 0 10px}.bcnum{display:flex;gap:8px}.bcnum input{flex:1;min-width:0;min-height:52px;font:600 19px var(--f-mono);letter-spacing:.06em;border:1px solid var(--line);border-radius:12px;padding:8px 12px;background:var(--surface);color:var(--ink)}.bcnum button{min-height:52px}body.bcopen{overflow:hidden}body.bcopen #toast{z-index:40;top:calc(env(safe-area-inset-top) + 70px);bottom:auto}"
    "\n</style>")

# TV photos screen (src/photos.js): ways in, and the TV's empty message
rep('<button data-act="tab" data-t="tv">Preview the TV screen</button><button data-act="tab" data-t="data">Import and backup</button></div></div>',
    '<button data-act="tab" data-t="tv">Preview the TV screen</button><button data-act="tab" data-t="photos">TV photos</button><button data-act="tab" data-t="data">Import and backup</button></div></div>')
rep("'<p style=\"margin-top:12px\"><button data-act=\"tab\" data-t=\"dates\">Manage dates and events</button></p>'};",
    "'<p style=\"margin-top:12px\" class=\"chips\"><button data-act=\"tab\" data-t=\"photos\">Add or remove TV photos</button><button data-act=\"tab\" data-t=\"dates\">Manage dates and events</button></p>'};")
rep("'<div class=\"empty\">Add photos to your Drive folder and they show up here.</div>'",
    "'<div class=\"empty\">Add photos on the TV photos screen and they show up here.</div>'")
rep("var slides=[['linear-gradient(135deg,#1D5FD6,#0A2A5E)','Photos from your Drive folder come later'],['linear-gradient(160deg,#7DB8FF,#1B3F82)','Photos from your Drive folder come later']];", "var slides=[];")

# Where we are (src/where.js): Today card, TV lines, its screen under Today
rep("var TABPARENT={cook:'dinners',recipes:'dinners',dates:'today',data:'today'};", "var TABPARENT={cook:'dinners',recipes:'dinners',dates:'today',data:'today',where:'today'};")
rep("+dn+useSoonCard()+noteCard()+wxc+", "+dn+whereCard()+useSoonCard()+noteCard()+wxc+")
rep("<div class=\"panel\"><h5>At a glance</h5><div>'+preppedTotal()", "<div class=\"panel\"><h5>At a glance</h5>'+tvWhere()+'<div>'+preppedTotal()")
rep("@media (prefers-reduced-motion:reduce){.deco .p{display:none}}\n", "@media (prefers-reduced-motion:reduce){.deco .p{display:none}}\n"
    ".wcard .row.dim .name{opacity:.6}.board .panel .ln.dim{opacity:.5}.wsteps{margin:0 0 12px;padding-left:22px}.wsteps li{margin:0 0 8px}"
    ".wlink{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:10px 22px;border-radius:99px;background:var(--accent);color:var(--accent-ink);font-weight:700;text-decoration:none}"
    ".wman{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:0 0 10px}.wman dt{color:var(--muted);font:500 13px var(--f-mono)}.wman dd{margin:0;font:600 15px var(--f-mono);word-break:break-all;user-select:all}\n")

# Budget (src/budget.js): its screen sits under Shop, next to the receipt scanner; a way in from Today too
rep("dates:'today',data:'today',where:'today'};", "dates:'today',data:'today',where:'today',budget:'groceries'};")
rep('<div class="chips"><button data-act="tab" data-t="dates">Dates and upkeep</button>',
    '<div class="chips"><button data-act="tab" data-t="dates">Dates and upkeep</button><button data-act="tab" data-t="budget">Budget</button>')
rep("@media (prefers-reduced-motion:reduce){.deco .p{display:none}}\n", "@media (prefers-reduced-motion:reduce){.deco .p{display:none}}\n"
    ".bcsel{width:100%;min-height:44px;border:1px solid var(--line);border-radius:12px;padding:6px 10px;background:var(--surface);color:var(--ink);font:500 15px var(--f-body)}.bcsel.unset{border-color:var(--low-bg);background:var(--warn-soft)}"
    ".rccat{margin-top:8px}.rchead{grid-template-columns:1fr 1fr 1fr}"
    ".rcsplit{margin:14px 0 0;padding:12px;border:1px solid var(--line);border-radius:16px;background:var(--accent-soft)}.rcsplit h4{margin:0 0 8px}.rcsplit ul{list-style:none;margin:0;padding:0}.rcsplit li{display:flex;align-items:center;gap:10px;margin:0 0 6px}.rcsplit li .bcsel{flex:1;min-width:0}.rcsplit li b{flex:none;min-width:70px;text-align:right}.rcsplit p{margin:6px 0 0;font-size:13.5px}"
    ".bmonth{display:flex;align-items:center;justify-content:center;gap:14px;margin:0 0 12px}.bmonth b{font-size:18px;min-width:160px;text-align:center}.bmonth button{min-width:48px;min-height:44px;border-radius:99px;font-size:22px}"
    ".btrips{list-style:none;margin:0;padding:0}.btrip{padding:12px 0;border-top:1px solid var(--line)}.btrip:first-child{border-top:0;padding-top:0}"
    ".bthead{display:flex;width:100%;align-items:center;gap:10px;text-align:left;background:none;border:0;padding:0;color:var(--ink);font:600 17px var(--f-body);cursor:pointer;min-height:44px}.bthead .name{flex:1}.bthead small{color:var(--muted);font-weight:400}.bthead b{font-size:18px}"
    ".bsplit{list-style:none;margin:6px 0 8px;padding:8px 12px;background:var(--accent-soft);border-radius:12px}.bsplit li{display:flex;justify-content:space-between;gap:10px;padding:3px 0;font-size:15px}.bsplit li b{font-variant-numeric:tabular-nums}"
    ".bitems .rows small{color:var(--muted)}"
    ".bbars{list-style:none;margin:0;padding:0}.bbars li{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:6px 0}.bbars li b{font-variant-numeric:tabular-nums}.bbars li i{grid-column:1/-1;display:block;height:6px;border-radius:99px;background:var(--accent);opacity:.7}"
    ".bline{display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:12px 0}.bln{min-height:44px;border:1px solid var(--line);border-radius:12px;padding:6px 10px;background:var(--surface);color:var(--ink);font:600 16px var(--f-body)}"
    ".blnum{display:flex;gap:8px;align-items:flex-end}.blnum label{display:flex;flex-direction:column;gap:3px;font:500 12px var(--f-mono);color:var(--muted);flex:1}.blnum input{min-height:44px;border:1px solid var(--line);border-radius:12px;padding:6px 10px;background:var(--surface);color:var(--ink);font:500 16px var(--f-body);width:100%;box-sizing:border-box}"
    ".bform .danger{background:#C2362B;border-color:#C2362B;color:#fff}\n")
# Ongoing projects (src/projects.js): Chores tab section, number 1 on the TV
rep("grp+'<details><summary>Add a chore</summary>", "grp+projectsHTML()+'<details><summary>Add a chore</summary>")
# Projects show on the TV inside the scrolling Chores box (tvChoreItems in app.src.html), number 1 first.
rep("@media (prefers-reduced-motion:reduce){.deco .p{display:none}}\n", "@media (prefers-reduced-motion:reduce){.deco .p{display:none}}\n"
    ".plist .prow{display:block;padding:10px 0;border-top:1px solid var(--line)}.plist .prow:first-child{border-top:0}"
    ".ptop{display:flex;align-items:center;gap:10px}.prank{flex:none;width:30px;height:30px;border-radius:99px;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;font-weight:700}"
    ".pname{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:0;background:none;color:var(--ink);padding:4px 0;min-height:44px;border-radius:8px}"
    ".pname b{font-size:17px}.pname small{color:var(--muted);font-size:13.5px}.pup{font-size:20px;color:var(--accent)}"
    ".pdet{margin-top:8px;padding:4px 12px 10px;border-radius:12px;background:var(--accent-soft)}.psteps .row{flex-wrap:wrap}.psteps .row:first-child{border-top:0}"
    ".pdate input{min-height:40px;border:1px solid var(--line);border-radius:10px;padding:4px 8px;background:var(--surface);color:var(--ink);font:500 15px var(--f-body)}"
    ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}"
    ".pacts{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}.pacts .danger{background:#C2362B;border-color:#C2362B;color:#fff}"
    ".pwin{margin:10px 0 0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between}.pideas{margin-top:10px;gap:6px}.pideas .chip{font-size:13.5px}"
    ".board .tvproj{margin-top:.5em;padding-top:.5em;border-top:1px solid rgba(127,127,127,.25)}.board .tvproj b{font-weight:700}\n")

out = 'module.exports = { APP_HTML: ' + json.dumps(html) + ' };\n'
(root / 'lib/page.js').write_text(out)
print('built', len(out))
