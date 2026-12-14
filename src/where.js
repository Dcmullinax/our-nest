/* ---------- Where we are: each phone's OwnTracks app reports in; this shows place names only ---------- */
var WSTALE=3*3600000;
function whereRows(){return (LAST.Where||[]).filter(function(r){return NAMES[r.who]})}
function myWhere(){return whereRows().filter(function(r){return r.who===me})[0]||null}
function wPlaces(){return (LAST.Places||[]).filter(function(p){return p.name})}
function wTime(v){var d=new Date(v);if(isNaN(d))return '';var t=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}),dd=new Date(d);dd.setHours(0,0,0,0);
  return dd.getTime()===today.getTime()?t:(dd.getTime()===addDays(today,-1)?'yesterday ':fmtD(dd)+' ')+t}
/* One line per person: {who, big, sub, dim} */
function whereLine(r){var n=NAMES[r.who];
  if(r.paused)return {who:n,big:'Sharing paused',sub:'',dim:true};
  if(!r.at)return {who:n,big:'Waiting for the phone',sub:'Nothing has come in yet',dim:true};
  var old=Date.now()-Date.parse(r.at)>WSTALE,big,sub;
  if(r.place){big=/^home$/i.test(r.place)?'Home':'At '+r.place;sub=r.since?'since '+wTime(r.since):''}
  else if(r.left&&r.leftAt&&Date.now()-Date.parse(r.leftAt)<2*3600000){big='On the way';sub='left '+r.left+' at '+wTime(r.leftAt)}
  else{big='Out';sub=''}
  if(old)sub='last seen '+wTime(r.at);
  if(r.batt!==''&&r.batt!=null&&+r.batt<=15)sub=(sub?sub+' · ':'')+'battery '+r.batt+'%';
  return {who:n,big:big,sub:sub,dim:old}}
function whereCard(){var rows=whereRows(),mine=myWhere();
  if(!rows.length&&!me)return '';
  if(!rows.length)return '<div class="card wcard"><h3>Where we are</h3><p class="muted" style="margin:-4px 0 10px">Show when you\'re home, at work or on the way, here and on the TV. Off until each of you turns it on.</p><button class="sm" data-act="tab" data-t="where">Set it up</button></div>';
  return '<div class="card wcard"><h3>Where we are</h3><ul class="rows">'+rows.map(function(r){var l=whereLine(r);
      return '<li class="row'+(l.dim?' dim':'')+'"><span class="name"><b>'+h(l.who)+'</b> · '+h(l.big)+(l.sub?'<br><small>'+h(l.sub)+'</small>':'')+'</span></li>'}).join('')+'</ul>'+
    '<p class="muted" style="margin:8px 0 0">'+(mine?'<button class="sm" data-act="wpause" data-p="'+(mine.paused?'':'1')+'">'+(mine.paused?'Resume my sharing':'Pause my sharing')+'</button> ':'')+
    (me?'<button class="sm" data-act="tab" data-t="where">'+(mine?'Settings':'Share mine too')+'</button>':'')+'</p></div>'}
function tvWhere(){var rows=whereRows();if(!rows.length)return '';
  return rows.map(function(r){var l=whereLine(r);return '<div class="ln'+(l.dim?' dim':'')+'"><b>'+h(l.who)+':</b> '+h(l.big)+(l.sub&&!l.dim?' <small>'+h(l.sub)+'</small>':'')+'</div>'}).join('')}
function wIsIphone(){return /iPhone|iPad|iPod/.test(navigator.userAgent)}
views.where=function(){
  var mine=myWhere(),su=ui.wsetup,ph=ui.wphone||(wIsIphone()?'iphone':'android'),pl=wPlaces();
  if(!me)return '<h2>Where we are</h2><div class="card"><p style="margin:0">Pick who is using this phone on the Today screen first. Each of you turns on your own sharing.</p></div>';
  var head='<h2>Where we are</h2><p class="muted" style="margin-top:-4px">Shows "Home", "At work" or "On the way" for each of you on Today and the TV. Only place names show, never a map. Our Nest keeps just your newest spot, nothing older.</p>';
  if(!mine)return head+'<div class="card"><h3>Your sharing is off</h3><p style="margin:0 0 10px">Turn it on, then set up the free OwnTracks app on your phone. It takes about 10 minutes. You can pause or turn it off anytime.</p><button class="primary" data-act="won" data-on="1">Turn on my sharing</button></div>'+wPlacesCard(pl);
  var st=mine.paused?'<p style="margin:0 0 10px"><b>Paused.</b> Nothing is kept while paused, and the TV shows "Sharing paused".</p><button class="primary" data-act="wpause" data-p="">Resume sharing</button>'
    :'<p style="margin:0 0 10px"><b>On.</b> '+(mine.at?'Last heard from your phone '+h(wTime(mine.at))+'.':'Nothing has come in from your phone yet. Do the steps below.')+'</p><button data-act="wpause" data-p="1">Pause</button>';
  var steps='',man='';
  if(su){
    var common=ph==='iphone'
      ?['Install <b>OwnTracks</b> from the App Store (free, no account).','Open it and allow location <b>Always</b>, with <b>Precise</b> on.','In OwnTracks, tap ⓘ then Settings and turn on <b>Allow remote configuration</b> (it may say external configuration).','Come back here and tap the blue button below. OwnTracks opens and fills everything in.','On the OwnTracks map, set monitoring to <b>Significant</b> (the icon at the top left).','Tap the send arrow once. Your line on Today should update within a minute.']
      :['Install <b>OwnTracks</b> from Google Play (free, no account).','Allow location <b>All the time</b>.','Phone Settings, Apps, OwnTracks, Battery: pick <b>Unrestricted</b>, so the phone doesn\'t put it to sleep.','In OwnTracks Preferences, turn on <b>Allow remote configuration</b> (it may say external configuration).','Come back here and tap the blue button below. OwnTracks opens and fills everything in.','In OwnTracks, set monitoring to <b>Significant</b>, and leave its small notification on.','Tap the send arrow once. Your line on Today should update within a minute.'];
    steps='<div class="chips" role="group" aria-label="Your phone" style="margin-bottom:10px">'+[['iphone','iPhone'],['android','Android']].map(function(x){return '<button class="chip'+(ph===x[0]?' on':'')+'" data-act="wphone" data-p="'+x[0]+'" aria-pressed="'+(ph===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>'+
      '<ol class="wsteps">'+common.map(function(s){return '<li>'+s+'</li>'}).join('')+'</ol>'+
      '<p><a class="btn primary wlink" href="'+h(su.link)+'">Set up OwnTracks with one tap</a></p>';
    man='<details><summary>Type it in by hand instead</summary><div class="body"><p class="muted" style="margin-top:0">In OwnTracks settings: Mode <b>HTTP</b>, then these. This password is only for your phone\'s OwnTracks, not for signing in.</p>'+
      '<dl class="wman"><dt>URL</dt><dd>'+h(su.url)+'</dd><dt>User name</dt><dd>'+h(su.user)+'</dd><dt>Password</dt><dd>'+h(su.key)+'</dd><dt>Tracker ID</dt><dd>'+h(su.tid)+'</dd></dl>'+
      '<p class="muted">Lost your phone, or think someone saw this? <button class="sm" data-act="wnewkey">Make a new password</button> The old one stops working right away.</p></div></details>';
  }else steps='<button class="primary" data-act="wsetup">Show the phone steps</button>';
  return head+'<div class="card"><h3>Your sharing</h3>'+st+'</div>'+
    '<div class="card"><h3>Set up your phone</h3>'+steps+man+'</div>'+wPlacesCard(pl)+
    '<div class="card"><h3>Stop for good</h3><p class="muted" style="margin:0 0 10px">Turns your sharing off and forgets your last spot. Then delete OwnTracks from your phone.</p><button class="sm" data-act="won" data-on="">Turn off my sharing</button></div>'};
function wPlacesCard(pl){var b=ui.wbusy;
  return '<div class="card"><h3>Places</h3><p class="muted" style="margin:-4px 0 10px">Our Nest says "Home" or "At work" when a phone is inside one of these circles. After changing places, tap the one-tap setup button again so your phone learns them.</p>'+
    '<ul class="rows">'+(pl.map(function(p){return '<li class="row"><span class="name">'+h(p.name)+'<br><small>within '+Math.round(num(p.r,150))+' m</small></span><button class="x" data-act="wrmplace" data-id="'+h(p.id)+'" aria-label="Remove '+h(p.name)+'">×</button></li>'}).join('')||'<li class="row muted">No places yet. Start with Home.</li>')+'</ul>'+
    '<form class="inline" data-form="wplace" style="margin-top:10px"><label class="grow">Place name<input id="wp-n" required maxlength="40" autocomplete="off" placeholder="Home, Work, School…" list="wpl"></label><datalist id="wpl"><option value="Home"><option value="Christina\'s work"><option value="Danny\'s work"><option value="School"></datalist>'+
    '<label>Size<select id="wp-r"><option value="100">Small (100 m)</option><option value="150" selected>House (150 m)</option><option value="300">Big (300 m)</option></select></label>'+
    '<button class="primary"'+(b?' disabled':'')+'>'+(b?'Finding you…':'Add where I am now')+'</button></form>'+
    '<p class="muted" style="margin:6px 0 0">Stand at the place when you add it. Your phone will ask to share your location once, just for this.</p></div>'}
function wcall(fn,arg,done){if(typeof window.nestCall!=='function')return;window.nestCall(fn,arg).then(function(S){if(S&&S.whereSetup)ui.wsetup=S.whereSetup;else if(fn!=='whereSetup')ui.wsetup=null;load(S);render();done&&done(true)},function(){toast('Could not reach Our Nest. Check your connection and try again.');done&&done(false)})}
Object.assign(A,{
won:function(d){var on=!!d.on;wcall('whereOn',{on:on},function(ok){if(ok)toast(on?'Sharing is on. Now set up your phone.':'Your sharing is off')})},
wpause:function(d){var p=!!d.p;wcall('wherePause',{paused:p},function(ok){if(ok)toast(p?'Paused. Nothing is kept until you resume.':'Sharing again')})},
wsetup:function(){wcall('whereSetup',{})},
wnewkey:function(){wcall('whereNewKey',{},function(ok){if(ok)toast('New password made. Tap the one-tap setup button again on your phone.')})},
wphone:function(d){ui.wphone=d.p},
wrmplace:function(d){var p=wPlaces().filter(function(x){return x.id===d.id})[0];if(!p)return;LAST.Places=(LAST.Places||[]).filter(function(x){return x.id!==d.id});op({t:'del',tab:'Places',key:d.id});toast(p.name+' removed')}
});
document.addEventListener('submit',function(e){var f=e.target;if(!f.dataset||f.dataset.form!=='wplace')return;e.preventDefault();e.stopImmediatePropagation();
  var n=($('#wp-n').value||'').trim().slice(0,40),r=$('#wp-r').value||'150';if(!n||ui.wbusy)return;
  if(!navigator.geolocation){toast('This phone can\'t share its location with the page.');return}
  ui.wbusy=1;render();
  navigator.geolocation.getCurrentPosition(function(pos){ui.wbusy=0;var c=pos.coords;
    if(c.accuracy>200){toast('Your phone isn\'t sure where it is (about '+Math.round(c.accuracy)+' m off). Step outside and try again.');render();return}
    var row={id:Date.now().toString(36),name:n,lat:c.latitude.toFixed(5),lon:c.longitude.toFixed(5),r:r};
    LAST.Places=(LAST.Places||[]).concat([row]);op({t:'upsert',tab:'Places',row:row});render();commit();toast(n+' added')},
  function(err){ui.wbusy=0;render();toast(err&&err.code===1?'Location is blocked for this site. Allow it in your browser settings, then try again.':'Couldn\'t find where you are. Try again.')},
  {enableHighAccuracy:true,timeout:20000,maximumAge:0})},true);
