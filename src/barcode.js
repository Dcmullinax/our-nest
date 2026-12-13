/* ---------- barcode scanner: point the phone at a product to add it to (or take it out of) the pantry ----------
   Uses the phone's own barcode reader where there is one (Android Chrome), else a small reader in /vendor (iPhone Safari).
   Names come from the free Open Food Facts databases (via /api/barcode), and every barcode they confirm is remembered
   in Settings.bcmem, so the second time it just works. */
var BCFMT=['ean_13','ean_8','upc_a','upc_e'];
function bcMem(){try{var o=JSON.parse(settings.bcmem||'{}');return o&&typeof o==='object'?o:{}}catch(x){return {}}}
function bcScript(src){return new Promise(function(ok,bad){var s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=function(){bad(new Error('load'))};document.head.appendChild(s)})}
function bcDetector(){if(bcDetector.p)return bcDetector.p;
  var nat=window.BarcodeDetector&&BarcodeDetector.getSupportedFormats?BarcodeDetector.getSupportedFormats().catch(function(){return []}):Promise.resolve([]);
  bcDetector.p=nat.then(function(f){
    if(f.indexOf('ean_13')>-1)return new BarcodeDetector({formats:BCFMT.filter(function(x){return f.indexOf(x)>-1})});
    return bcScript('/vendor/barcode-detector.js').then(function(){var B=window.BarcodeDetectionAPI;
      B.setZXingModuleOverrides({locateFile:function(p,pre){return /\.wasm$/.test(p)?'/vendor/zxing_reader.wasm':pre+p}});
      return new B.BarcodeDetector({formats:BCFMT})})}).catch(function(e){bcDetector.p=null;throw e});
  return bcDetector.p}
/* A short shopping-list name from a product title: "Great Value Boneless Skinless Chicken Thighs, 48 oz" -> "Boneless skinless chicken thighs". */
function bcShort(p){var n=String(p.name||''),b=String(p.brand||'').trim();
  if(b&&n.toLowerCase().indexOf(b.toLowerCase())===0)n=n.slice(b.length);
  n=n.replace(/\b\d+(\.\d+)?\s*(oz|fl\.? ?oz|lb|lbs|g|kg|ml|l|ct|count|pk|pack)\b.*$/i,'').replace(/[,\-–:|]+\s*$/,'').replace(/^[\s,\-–:]+/,'').trim();
  n=n.split(/\s+/).slice(0,6).join(' ');return n?cap(n.charAt(0)+n.slice(1).toLowerCase()):''}
var BCFILL=/^(organic|natural|boneless|skinless|whole|large|small|fresh|original|classic|family|size|value|pack|premium|select|choice|style|the|and|with|of|in)$/;
/* A pantry item that is clearly the same thing: every real word of the product's short name is in it. */
function bcSame(short){var w=npWords(short).filter(function(x){return !BCFILL.test(x)});if(!w.length)return null;
  return master.filter(function(m){var nw=npWords(m.n);return w.every(function(a){return nw.some(function(b){return b===a||b===a+'s'||a===b+'s'||b===a+'es'||a===b+'es'})})})
    .sort(function(a,b){return a.n.length-b.n.length})[0]||null}
function bcWhere(p){var t=(p.tags||[]).join(' ');if(p.pet||p.home)return 'Pets & home';
  if(/frozen/.test(t))return 'Freezer';
  if(/dairies|dairy|cheeses|yogurts|milks|eggs|fresh|refrigerated|meats|poultry|seafood|fish|butters|creams|deli|hams|sausages/.test(t))return 'Fridge';
  return 'Pantry'}

function bcOpen(){if($('#bc'))return;ui.bc={mode:ui.bcMode||'add',st:'start',n:0};
  var d=document.createElement('div');d.id='bc';d.className='bc';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Scan a barcode');
  d.innerHTML='<video id="bcv" playsinline muted autoplay></video><div class="bcframe" aria-hidden="true"><i></i></div>'+
    '<div class="bctop"><button class="bcclose" data-act="bcclose" aria-label="Close the scanner">×</button><div class="seg bcmode" role="group" aria-label="What to do with each item"></div></div>'+
    '<div class="bcsheet" id="bcsheet" aria-live="polite"></div>';
  document.body.appendChild(d);document.body.classList.add('bcopen');bcDraw();bcStart()}
function bcClose(){bcStop();var d=$('#bc');if(d)d.remove();document.body.classList.remove('bcopen');var n=ui.bc&&ui.bc.n;ui.bc=null;if(n)toast(n+' item'+(n===1?'':'s')+' updated')}
function bcStop(){var b=ui.bc;clearTimeout(bcLoop.t);if(b&&b.stream){b.stream.getTracks().forEach(function(t){t.stop()});b.stream=null}}
function bcStart(){var b=ui.bc;if(!b)return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){b.st='manual';b.msg='This browser cannot use the camera here. Type the numbers under the barcode instead.';bcDraw();return}
  b.st='start';b.msg='';bcDraw();
  Promise.all([navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}}),bcDetector()])
  .then(function(r){if(ui.bc!==b){r[0].getTracks().forEach(function(t){t.stop()});return}
    b.stream=r[0];b.det=r[1];var v=$('#bcv');v.srcObject=b.stream;var pl=v.play();if(pl&&pl.catch)pl.catch(function(){});b.st='scan';bcDraw();bcLoop()})
  .catch(function(e){if(ui.bc!==b)return;bcStop();b.st='manual';
    b.msg=e&&e.name==='NotAllowedError'?'The camera is blocked for this site. Allow it in your phone\'s settings for the browser, or type the numbers under the barcode.':
      e&&e.name==='NotFoundError'?'No camera found. Type the numbers under the barcode instead.':'Could not start the camera. Type the numbers under the barcode instead.';bcDraw()})}
function bcLoop(){var b=ui.bc;if(!b||b.st!=='scan'||!b.det)return;var v=$('#bcv');
  if(!v||v.readyState<2){bcLoop.t=setTimeout(bcLoop,200);return}
  b.det.detect(v).then(function(found){if(ui.bc!==b||b.st!=='scan')return;
    var c=(found||[]).map(function(x){return String(x.rawValue||'').replace(/\D/g,'')}).filter(function(x){return x.length>=6})[0];
    /* the same code twice in a row, so a half-seen barcode is never taken */
    if(c&&c===b.skip&&Date.now()<b.skipUntil)c='';
    if(c&&c===b.last){b.last='';if(navigator.vibrate)navigator.vibrate(60);bcFound(c);return}
    b.last=c||'';bcLoop.t=setTimeout(bcLoop,c?60:180)}).catch(function(){bcLoop.t=setTimeout(bcLoop,400)})}
function bcFound(code){var b=ui.bc;if(!b)return;var mem=bcMem()[code];
  b.code=code;b.qty=1;b.prod=null;b.fixed=false;b.edit=false;NP.bc=null;
  if(mem&&mem.n){var m=findM(mem.n);b.name=m?m.n:mem.n;b.dest=m?m.c:(cats.indexOf(mem.c)>-1?mem.c:'Pantry');b.known=true;b.st='found';bcDraw();return}
  b.known=false;b.st='look';bcDraw();
  fetch('/api/barcode?code='+encodeURIComponent(code),{credentials:'same-origin'})
  .then(function(r){if(r.status===401){location.href='/login';throw new Error('Signed out')}return r.json()})
  .then(function(j){if(ui.bc!==b||b.code!==code)return;var p=j&&j.result;b.prod=p||null;
    if(p){var short=bcShort(p),m=bcSame(short);
      b.name=m?m.n:short||cap(p.name);b.dest=m?m.c:bcWhere(p);b.edit=false}
    else{b.name='';b.dest='Pantry';b.edit=true;ui.npFocus=null}
    b.st='found';bcDraw();if(b.edit)bcFocusName()})
  .catch(function(){if(ui.bc!==b)return;b.name='';b.dest='Pantry';b.edit=true;b.st='found';b.msg='Could not look that up right now.';bcDraw()})}
function bcFocusName(){setTimeout(function(){var el=document.querySelector('#bc input[data-np]');if(el)el.focus()},50)}
function bcNP(){var b=ui.bc;if(NP.bc&&NP.bc.b===b&&NP.bc.code===b.code)return;
  NP.bc={b:b,code:b.code,hint:b.prod?b.prod.name:'',get:function(){return ui.bc?ui.bc.name||'':''},
    set:function(v){var x=ui.bc;if(!x)return;x.name=v;x.fixed=true;var m=findM(v);if(m)x.dest=m.c},
    done:function(){if(ui.bc){ui.bc.edit=false;bcDraw()}}}}
function bcAlt(b){var sug=npSuggest([b.name,b.prod?b.prod.name:''],b.name,3).filter(function(n){return findM(n)});
  return sug.length?'<div class="chips npsug bcalt"><span class="npl">Or is it</span>'+sug.map(function(n){return '<button class="chip" data-act="nppick" data-np="bc" data-v="'+h(n)+'">'+h(n)+'</button>'}).join('')+'</div>':''}
function bcDraw(){var b=ui.bc,el=$('#bcsheet');if(!b||!el)return;
  var mode=$('#bc .bcmode');if(mode)morph(mode,[['add','Adding'],['use','Used up']].map(function(x){var on=b.mode===x[0];return '<button class="'+(on?'on-have':'')+'" data-act="bcmode" data-v="'+x[0]+'" aria-pressed="'+on+'">'+x[1]+'</button>'}).join(''));
  $('#bc').classList.toggle('live',b.st==='scan'||b.st==='start');
  var tally=b.n?'<p class="bctally">'+b.n+' done so far</p>':'',html;
  if(b.st==='start')html='<p class="bcmsg">Starting the camera…</p>';
  else if(b.st==='scan')html='<p class="bcmsg">Point at the barcode. Hold still for a second.</p>'+tally+'<button class="bclink" data-act="bctype">Type the numbers instead</button>';
  else if(b.st==='look')html='<p class="bcmsg">Looking up '+h(b.code)+'…</p>';
  else if(b.st==='manual')html=(b.msg?'<p class="bcmsg">'+h(b.msg)+'</p>':'')+'<form class="bcnum" data-form="bcnum"><input id="bc-num" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="Numbers under the barcode" aria-label="Barcode numbers"><button class="primary">Look up</button></form>'+tally+(navigator.mediaDevices?'<button class="bclink" data-act="bcrescan">Use the camera</button>':'');
  else{bcNP();var m=findM(b.name),have=m?(pantry[m.n]||0):0,use=b.mode==='use',st=m&&m.c==='Staples',
      chip=function(v){var on=b.dest===v;return '<button class="chip'+(on?' on':'')+'" data-act="bcdest" data-v="'+h(v)+'" aria-pressed="'+on+'">'+h(v)+'</button>'};
    html=(b.msg?'<p class="bcmsg">'+h(b.msg)+'</p>':'')+
      (b.edit?npHTML('bc','Name for this item'):'<button class="rcnamebtn bcname" data-act="bcedit" aria-label="'+h(b.name)+'. Tap to change the name"><span class="rcn">'+h(b.name||'What is it?')+'</span><span class="rcpen" aria-hidden="true">✎</span></button>')+
      '<p class="bcsub">'+(b.known?'✓ Known item':b.prod?'Found: '+h([b.prod.brand&&b.prod.name.toLowerCase().indexOf(b.prod.brand.toLowerCase())!==0?b.prod.brand:'',b.prod.name,b.prod.name.indexOf(b.prod.size)>-1?'':b.prod.size].filter(Boolean).join(' · ').slice(0,90)):'Not in the free product list. Type what it is once, and next time it knows.')+(m?' · you have '+(st?(have>1?'plenty':have?'a little':'none'):have):'')+'</p>'+
      (!b.known&&!b.edit?bcAlt(b):'')+
      (!m||!b.known?'<div class="chips rcpick" role="group" aria-label="Where it goes">'+RCWHERE.map(function(w){return chip(w[0])}).join('')+'</div>':'')+
      '<div class="bcgo">'+(st?'':'<span class="count"><button data-act="bcq" data-d="-1" aria-label="One less">−</button><span>'+b.qty+'</span><button data-act="bcq" data-d="1" aria-label="One more">+</button></span>')+
      '<button class="primary bcsave" data-act="bcsave"'+(String(b.name||'').trim()?'':' disabled')+'>'+(use?(st?'Mark it low':'Used '+b.qty):(st?'Mark it stocked':'Add '+b.qty))+'</button></div>'+
      '<button class="bclink" data-act="bcrescan">Not this. Scan again</button>'}
  morph(el,html)}
Object.assign(A,{
bcopen:function(){bcOpen()},
bcclose:function(){bcClose()},
bcmode:function(d){if(!ui.bc)return;ui.bc.mode=ui.bcMode=d.v==='use'?'use':'add';bcDraw()},
bctype:function(){var b=ui.bc;if(!b)return;bcStop();b.st='manual';b.msg='';bcDraw();setTimeout(function(){var i=$('#bc-num');if(i)i.focus()},50)},
bcrescan:function(){var b=ui.bc;if(!b)return;b.msg='';b.code='';if(b.stream){b.st='scan';bcDraw();bcLoop()}else bcStart()},
bcedit:function(){var b=ui.bc;if(!b)return;b.edit=true;NP.bc=null;bcNP();NP.bc.first=b.name;bcDraw();ui.npFocus='bc'},
bcdest:function(d){if(ui.bc&&cats.indexOf(d.v)>-1){ui.bc.dest=d.v;bcDraw()}},
bcq:function(d){if(ui.bc){ui.bc.qty=Math.max(1,ui.bc.qty+parseInt(d.d,10));bcDraw()}},
bcsave:function(){var b=ui.bc;if(!b)return;var n=cap(String(b.name||'').trim());if(!n)return;
  var m=findM(n),dest=cats.indexOf(b.dest)>-1?b.dest:(m?m.c:'Pantry');
  if(m&&!b.known&&m.c!==dest){m.c=dest;op({t:'upsert',tab:'Pantry',row:pRow(m)})}
  n=ensure(n,dest,'Anywhere');var staple=isSt(n),msg;
  if(b.mode==='use'){if(staple){setCount(n,Math.min(1,pantry[n]||0));msg=n+' marked low'}else{bumpCount(n,-b.qty);msg=n+': '+(pantry[n]||0)+' left'}}
  else{var li=rcOpen(n,false);if(li){li.b=true;if(staple)li.prev=pantry[n]||0;op({t:'upsert',tab:'Grocery',row:{id:li.id,item:li.n,qty:li.q,store:li.s,bought:'yes',prev:li.prev==null?'':li.prev}})}
    if(staple){setCount(n,2);msg=n+' stocked'}else{bumpCount(n,b.qty);msg=n+': now '+pantry[n]}if(li)msg+=', ticked off the list'}
  var mem=bcMem();delete mem[b.code];mem[b.code]={n:n,c:findM(n)?findM(n).c:dest};
  var ks=Object.keys(mem);if(ks.length>1500)ks.slice(0,ks.length-1500).forEach(function(k){delete mem[k]});
  settings.bcmem=JSON.stringify(mem);op({t:'upsert',tab:'Settings',row:{key:'bcmem',value:settings.bcmem}});
  b.n++;toast(msg);b.skip=b.code;b.skipUntil=Date.now()+3000;b.code='';b.msg='';NP.bc=null;
  if(b.stream){b.st='scan';bcDraw();bcLoop()}else{b.st='manual';bcDraw()}}});
F.bcnum=function(){var b=ui.bc,v=($('#bc-num')||{}).value||'';v=v.replace(/\D/g,'');if(!b)return;if(v.length<6){b.msg='That looks too short. Barcodes have 8 to 13 numbers.';bcDraw();return}b.msg='';bcFound(v)};
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&$('#bc')){bcClose();render()}});
document.addEventListener('visibilitychange',function(){var b=ui.bc;if(!b)return;if(document.visibilityState==='hidden'){bcStop();if(b.st==='scan')b.st='start'}else if(b.st==='start')bcStart()});

/* A phone that keeps the app open (home-screen app, or a tab left open) quietly reloads once a new version is live,
   at a moment when nothing is being typed or scanned, so new features show up without closing the app. */
var BUILD0=null;
function nestVersion(S){var b=S&&S.build;if(!b)return;if(BUILD0==null){BUILD0=b;return}if(b===BUILD0)return;
  var a=document.activeElement,busy=ui.rc||ui.bc||ui.rcBusy||(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))||(typeof pending!=='undefined'&&pending)||Q.length;
  if(!busy)location.reload()}
