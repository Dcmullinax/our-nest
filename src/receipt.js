/* ---------- name picker: tap a name to fix it, with pantry suggestions as you type (receipts and barcodes) ---------- */
function npWords(s){return String(s||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(function(w){return w.length>1})}
function npSub(a,b){if(a.charAt(0)!==b.charAt(0))return false;var j=0;for(var i=0;i<b.length&&j<a.length;i++)if(b.charAt(i)===a.charAt(j))j++;return j===a.length}
/* How well typed words (or a receipt's abbreviations) fit a name: "chick" and "CHKN THGH" both find "Chicken thighs". */
function npScore(q,n){var qw=npWords(q),nw=npWords(n),s=0,hit=0;if(!qw.length||!nw.length)return 0;
  qw.forEach(function(a){var best=0;nw.forEach(function(b,k){var v=b===a?3:b.indexOf(a)===0?2.5:a.indexOf(b)===0&&b.length>2?2:a.length>2&&b.indexOf(a)>-1?1.5:a.length>2&&npSub(a,b)?1:0;if(v>best)best=v});s+=best});
  nw.forEach(function(b){if(qw.some(function(a){return b===a||b.indexOf(a)===0||a.indexOf(b)===0||(a.length>2&&npSub(a,b))}))hit++});
  return s?s+hit/nw.length:0}
function npNames(){var seen={},out=[];function add(n){n=String(n||'').trim();var k=n.toLowerCase();if(n&&!seen[k]){seen[k]=1;out.push(n)}}
  master.forEach(function(m){add(m.n)});var o=rcMem();Object.keys(o).forEach(function(k){if(o[k]&&o[k].n)add(o[k].n)});return out}
function npSuggest(qs,skip,max){skip=String(skip||'').trim().toLowerCase();var sc=npNames().map(function(n){var v=0;qs.forEach(function(q,i){var x=npScore(q,n)*(i?0.8:1);if(x>v)v=x});return [n,v]})
  .filter(function(x){return x[1]>=1&&x[0].toLowerCase()!==skip});sc.sort(function(a,b){return b[1]-a[1]||a[0].length-b[0].length});return sc.slice(0,max||6).map(function(x){return x[0]})}
var NP={};/* id -> {get, set, hint (extra text to match, like the receipt line), done} */
function npSugHTML(id){var c=NP[id];if(!c)return '';var v=c.get(),sug=npSuggest(v&&v!==c.first?[v]:[v,c.hint||''],v);
  return sug.length?'<span class="npl">'+(v&&v!==c.first?'Matches':'Did you mean')+'</span>'+sug.map(function(n){return '<button class="chip" data-act="nppick" data-np="'+h(id)+'" data-v="'+h(n)+'">'+(findM(n)?'':'+ ')+h(n)+'</button>'}).join(''):'<span class="npl">'+(v?'New item. Tap Done to keep this name.':'Type what it is.')+'</span>'}
function npHTML(id,label){var c=NP[id];c.first=c.first==null?c.get():c.first;
  return '<div class="np"><div class="npin"><input class="npinput" data-np="'+h(id)+'" value="'+h(c.get())+'" aria-label="'+h(label||'Item name')+'" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" spellcheck="false"><button class="npx" data-act="npclear" data-np="'+h(id)+'" aria-label="Clear the name">×</button></div>'+
    '<div class="chips npsug" id="npsug-'+h(id.replace(/\W/g,''))+'">'+npSugHTML(id)+'</div>'+
    '<div class="npacts"><button class="primary" data-act="npdone" data-np="'+h(id)+'">Done</button></div></div>'}
function npRefresh(id){var el=document.getElementById('npsug-'+id.replace(/\W/g,''));if(el)el.innerHTML=npSugHTML(id)}
function npFocus(id){ui.npFocus=id}
Object.assign(A,{
nppick:function(d){var c=NP[d.np];if(c){c.set(d.v);c.done()}},
npclear:function(d){var c=NP[d.np];if(c){c.set('');c.first='';ui.npFocus=d.np;var el=document.querySelector('input[data-np="'+d.np+'"]');if(el)el.value=''}},
npdone:function(d){var c=NP[d.np];if(c){var v=String(c.get()||'').trim();if(v){c.set(cap(v));c.done()}else ui.npFocus=d.np}}});
/* Runs after the app's own click handler, still inside the tap, so the phone keyboard opens on the name. */
document.addEventListener('click',function(){var id=ui.npFocus;if(!id)return;ui.npFocus=null;var el=document.querySelector('input[data-np="'+id+'"]');if(el){el.focus();try{el.select()}catch(x){}}});
/* Keep the keyboard up while tapping a suggestion, so nothing jumps under the finger. */
document.addEventListener('pointerdown',function(e){if(e.target.closest&&e.target.closest('.npsug button,.npx'))e.preventDefault()});
document.addEventListener('input',function(e){var t=e.target,id=t.dataset&&t.dataset.np;if(!id||!NP[id])return;NP[id].set(t.value);npRefresh(id)});
document.addEventListener('keydown',function(e){var t=e.target,id=t.dataset&&t.dataset.np;if(!id||e.key!=='Enter')return;e.preventDefault();A.npdone({np:id});t.blur();render();commit()});

/* ---------- receipt scanner: snap a receipt, check what was read, add it to the pantry and tick the list ---------- */
function money(v){v=num(v);return '$'+v.toFixed(2)}
function rcRows(){return (LAST.Receipts||[]).slice().sort(function(a,b){return String(b.date+b.id).localeCompare(String(a.date+a.id))})}
function rcOpen(n,misc){n=String(n||'').trim().toLowerCase();return list.filter(function(i){return !i.b&&!!i.m===!!misc&&i.n.toLowerCase()===n})[0]}
function rcStore(s){s=String(s||'').trim().toLowerCase();return stores.filter(function(x){return x.toLowerCase()===s})[0]||''}
var RCWHERE=[['Fridge','Fridge'],['Freezer','Freezer'],['Pantry','Pantry'],['Pets & home','Pets & home'],['Staples','Staples']];
function rcKey(x){return String(x||'').trim().toLowerCase().replace(/\s+/g,' ')}
function rcMem(){try{var o=JSON.parse(settings.rcmem||'{}');return o&&typeof o==='object'?o:{}}catch(x){return {}}}
function rcSt(s){return rcKey(s).replace(/[^a-z0-9 ]/g,'')}
function rcFind(mem,st,code,text,name){st=rcSt(st);return (code&&mem['c:'+st+'|'+code])||mem['s:'+st+'|'+rcKey(text)]||mem['t:'+rcKey(text)]||mem['n:'+rcKey(name)]||null}
function rcPut(mem,k,r){delete mem[k];mem[k]=r}
/* What they typed over earlier guesses, this store first, newest first: sent to the reader so it learns the store's shorthand. */
function rcLearned(store){var mem=rcMem(),st=rcSt(store),mine=[],other=[];Object.keys(mem).reverse().forEach(function(k){var r=mem[k];if(k.indexOf('s:')!==0||!r||!r.n||r.d==='skip')return;var p=k.slice(2).split('|'),e={store:p[0],text:p.slice(1).join('|'),name:r.n};(st&&p[0]===st?mine:other).push(e)});return mine.concat(other).slice(0,150)}
function rcNP(i){var id='rc'+i;if(NP[id]&&NP[id].i===i&&NP[id].rc===ui.rc)return;var it=ui.rc.items[i];
  NP[id]={i:i,rc:ui.rc,hint:it.text,get:function(){return ui.rc&&ui.rc.items[i]?ui.rc.items[i].name:''},set:function(v){var x=ui.rc&&ui.rc.items[i];if(x){x.name=v;x.known=false;x.sure=true;var m=findM(v);if(m&&x.dest!=='spend'&&x.dest!=='skip')x.dest=m.c}},done:function(){ui.rcEdit=null}}}
function rcOk(d){return d==='spend'||d==='skip'||cats.indexOf(d)>-1}
function receiptCard(){
  var rc=ui.rc;
  if(rc)return receiptReview(rc);
  var mo=iso(today).slice(0,7),rows=rcRows(),mine=rows.filter(function(r){return String(r.date).slice(0,7)===mo}),spent=mine.reduce(function(s,r){return s+num(r.total)},0);
  var busy=ui.rcBusy?'<div class="banner" role="status" style="margin-top:10px"><strong>Reading your receipt…</strong><br><small class="muted">This takes about 10 to 20 seconds.</small></div>':'';
  var err=ui.rcErr?'<p class="muted" role="alert" style="margin:10px 0 0">'+h(ui.rcErr)+'</p>':'';
  var recent=rows.length?'<details class="flat"><summary>Recent receipts</summary><div class="body"><ul class="rows">'+rows.slice(0,8).map(function(r){var n=0;try{n=JSON.parse(r.items||'[]').length}catch(x){}return '<li class="row"><span class="name">'+h(r.store||'Store')+' <small>'+h(r.date?fmtD(pDate(r.date)):'')+(n?' · '+n+' items':'')+'</small></span><b>'+money(r.total)+'</b><button class="x" data-act="rcdel" data-id="'+h(r.id)+'" aria-label="Delete this receipt">×</button></li>'}).join('')+'</ul></div></details>':'';
  return '<div class="card"><h3>Got a receipt?</h3><p class="muted" style="margin:-4px 0 10px">Snap it and the app adds what you bought to the pantry, ticks it off the list and splits it into budget categories. You check it first.</p>'+
    '<label class="btn primary filebtn'+(ui.rcBusy?' off':'')+'"><input type="file" accept="image/*" data-receipt="1"'+(ui.rcBusy?' disabled':'')+' hidden>📷 Scan a receipt</label>'+
    '<p class="muted" style="margin:10px 0 0">'+(mine.length?'This month: <b>'+money(spent)+'</b> over '+mine.length+' trip'+(mine.length===1?'':'s')+'. ':'')+'<button class="sm" data-act="tab" data-t="budget">Budget</button></p>'+busy+err+recent+'</div>'}
function receiptReview(rc){
  var cnt={p:0,s:0,k:0};rc.items.forEach(function(it){if(it.dest==='skip')cnt.k++;else if(it.dest==='spend')cnt.s++;else cnt.p++});
  var rows=rc.items.map(function(it,i){var m=findM(it.name),skip=it.dest==='skip',li=skip?null:it.dest==='spend'?rcOpen(it.name,true):rcOpen(m?m.n:it.name,false),ed=ui.rcEdit===i&&!skip,
      chip=function(v,lab){var on=it.dest===v;return '<button class="chip'+(on?' on':'')+'" data-act="rcdest" data-i="'+i+'" data-v="'+h(v)+'" aria-pressed="'+on+'">'+h(lab)+'</button>'};
    if(ed)rcNP(i);
    var guess=!skip&&!it.known&&it.sure===false&&!m;
    return '<li class="row rcrow'+(skip?' done':'')+(guess?' guess':'')+'">'+
      (ed?npHTML('rc'+i,'Name for '+it.text):'<button class="rcnamebtn" data-act="rcedit" data-i="'+i+'"'+(skip?' disabled':'')+' aria-label="'+h(it.name)+'. Tap to change the name"><span class="rcn">'+h(it.name)+'</span><span class="rcpen" aria-hidden="true">✎</span></button>')+
      '<div class="rcmeta"><small>'+(it.text&&it.text.toLowerCase()!==String(it.name).toLowerCase()?'Receipt says “'+h(it.text)+'”':'&nbsp;')+'</small></div>'+
      '<div class="rcctl"><span class="count"><button data-act="rcq" data-i="'+i+'" data-d="-1" aria-label="One less '+h(it.name)+'"'+(skip?' disabled':'')+'>−</button><span>'+it.qty+'</span><button data-act="rcq" data-i="'+i+'" data-d="1" aria-label="One more '+h(it.name)+'"'+(skip?' disabled':'')+'>+</button></span>'+
      '<label class="rcprice">$<input data-rcp="'+i+'" inputmode="decimal" value="'+h(it.price?num(it.price).toFixed(2):'')+'" aria-label="Price"'+(skip?' disabled':'')+'></label></div>'+
      '<div class="chips rcpick" role="group" aria-label="Where '+h(it.name)+' goes">'+RCWHERE.map(function(w){return chip(w[0],w[1])}).join('')+chip('spend','Spending only')+chip('skip','Skip')+'</div>'+
      (skip?'':'<div class="rccat">'+bcSel('data-rcc="'+i+'"',it.cat,'Budget category for '+it.name)+'</div>')+
      '<div class="rcnote">'+(guess?'<b>Best guess.</b> Tap the name to fix it. ':'')+(skip?'Left off this receipt.':it.dest==='spend'?'Counts in spending, not the pantry.':(m?'Adds '+it.qty+' to your '+h(m.n)+(m.c!==it.dest?' and moves it to '+h(it.dest):''):'New in your pantry, under '+h(it.dest))+'.')+(li?' <span class="tag">✓ on your list</span>':'')+'</div></li>'}).join('');
  var sum=[cnt.p?cnt.p+' to the pantry':'',cnt.s?cnt.s+' spending only':'',cnt.k?cnt.k+' skipped':''].filter(Boolean).join(' · ');
  return '<div class="card rcard"><h3>Check your receipt</h3><p class="muted" style="margin:-4px 0 10px">Tap a name to fix it. For each item, tap where it goes: <b>Spending only</b> for things like a pet warmer, <b>Skip</b> to leave it off. Check each budget category. Next time it remembers your fixes for this store.</p>'+
    '<div class="rchead"><label class="full">Store<input data-rcf="store" value="'+h(rc.store)+'" autocomplete="off"></label><label>Date<input type="date" data-rcf="date" value="'+h(rc.date)+'"></label><label>Total<input data-rcf="total" inputmode="decimal" value="'+h(rc.total?num(rc.total).toFixed(2):'')+'"></label><label>Tax<input data-rcf="tax" inputmode="decimal" value="'+h(rc.tax?num(rc.tax).toFixed(2):'')+'" placeholder="0.00"></label></div>'+
    '<ul class="rows">'+rows+'</ul>'+rcSplitHTML(rc)+
    '<div class="rcbar"><span class="rcsum">'+h(sum)+'</span><button data-act="rccancel">Cancel</button><button class="primary" data-act="rcsave">Save receipt</button></div></div>'}
function shrinkPhoto(file,done){var url=URL.createObjectURL(file),img=new Image();
  img.onload=function(){var max=2400,w=img.naturalWidth,ht=img.naturalHeight,k=Math.min(1,max/Math.max(w,ht)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(ht*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);var d=c.toDataURL('image/jpeg',0.85);done(d.slice(d.indexOf(',')+1))};
  img.onerror=function(){URL.revokeObjectURL(url);done(null)};img.src=url}
function scanReceipt(file){ui.rcBusy=true;ui.rcErr='';render();
  shrinkPhoto(file,function(b64){
    if(!b64){ui.rcBusy=false;ui.rcErr='Could not open that photo. Try taking it again.';render();return}
    fetch('/api/receipt',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:b64,type:'image/jpeg',pantry:master.map(function(m){return m.n}),list:list.filter(function(i){return !i.b}).map(function(i){return i.n}),stores:stores.filter(function(s){return s!=='Anywhere'}),learned:rcLearned(''),cats:bcNames()})})
    .then(function(r){if(r.status===401){location.href='/login';throw new Error('Signed out')}return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.error||'Could not read that receipt. Try again.');return j.result})})
    .then(function(o){ui.rcBusy=false;var st=rcStore(o.store);
      ui.rc={store:st||cap(o.store||''),date:/^\d{4}-\d{2}-\d{2}$/.test(o.date||'')?o.date:iso(today),total:num(o.total),tax:num(o.tax),taxes:Array.isArray(o.taxes)?o.taxes.map(function(t){return {code:String(t&&t.code||''),amount:num(t&&t.amount)}}):[],
        items:o.items.map(function(x){var mem=rcMem(),text=String(x.text||''),code=String(x.code||'').replace(/\D/g,''),guess=findM(x.name),rem=rcFind(mem,st||o.store,code,text,x.name);
          if(rem&&rem.n&&findM(rem.n))guess=findM(rem.n);
          var dest=rem&&rcOk(rem.d)?rem.d:guess?guess.c:x.track?(cats.indexOf(x.where)>-1?x.where:'Pantry'):'spend';
          var nm=guess?guess.n:cap(rem&&rem.n||x.name||text||'Item'),byName=mem['n:'+rcKey(nm)],cat=rem&&bcOk(rem.b)?rem.b:byName&&bcOk(byName.b)?byName.b:bcOk(x.cat)?x.cat:'';
          return {text:text,code:code,ai:String(x.name||''),sure:x.sure!==false,known:!!(rem&&rem.n),name:nm,qty:Math.max(1,parseInt(x.qty,10)||1),price:num(x.price),dest:dest,cat:cat,tg:String(x.taxcode||'').trim()}})};
      ui.rcEdit=null;
      render();window.scrollTo(0,0)})
    .catch(function(e){ui.rcBusy=false;ui.rcErr=e&&e.message&&e.message!=='Failed to fetch'?e.message:'Could not reach the app. Check your connection and try again.';render()})})}
Object.assign(A,{
rcq:function(d){var it=ui.rc&&ui.rc.items[d.i];if(it)it.qty=Math.max(1,it.qty+parseInt(d.d,10))},
rcdest:function(d){var it=ui.rc&&ui.rc.items[d.i];if(it&&rcOk(d.v))it.dest=d.v},
rccancel:function(){ui.rc=null;ui.rcEdit=null},
rcedit:function(d){var i=parseInt(d.i,10);if(!ui.rc||!ui.rc.items[i])return;ui.rcEdit=i;rcNP(i);NP['rc'+i].first=ui.rc.items[i].name;ui.npFocus='rc'+i},
rcdel:function(d){LAST.Receipts=(LAST.Receipts||[]).filter(function(r){return String(r.id)!==String(d.id)});op({t:'del',tab:'Receipts',key:d.id});toast('Receipt deleted')},
rcsave:function(){var rc=ui.rc;if(!rc)return;ui.rcEdit=null;var added=0,ticked=0,fresh=0,spend=0,st=rcStore(rc.store),kept=[],mem=rcMem(),tx=rcTaxOf(rc),nocat=0;
  rc.items.forEach(function(it,ix){var n=String(it.name||'').trim();if(!n||!rcOk(it.dest))return;
    var r={d:it.dest,n:it.dest==='skip'?'':cap(n)},sk=rcSt(rc.store);if(bcOk(it.cat))r.b=it.cat;if(it.text){rcPut(mem,'t:'+rcKey(it.text),r);if(sk)rcPut(mem,'s:'+sk+'|'+rcKey(it.text),r)}if(it.code&&sk)rcPut(mem,'c:'+sk+'|'+it.code,r);rcPut(mem,'n:'+rcKey(n),r);if(it.ai&&rcKey(it.ai)!==rcKey(n))rcPut(mem,'n:'+rcKey(it.ai),r);
    if(it.dest==='skip')return;kept.push([cap(n),it.qty,cents(it.price),bcOk(it.cat)?it.cat:'',tx[ix]]);if(!bcOk(it.cat))nocat++;
    if(it.dest==='spend'){spend++;var mi=rcOpen(n,true);if(mi){mi.b=true;op({t:'upsert',tab:'Grocery',row:{id:mi.id,item:mi.n,qty:mi.q,store:mi.s,bought:'yes',prev:'',misc:'yes'}});ticked++}return}
    var m=findM(n);if(!m)fresh++;else if(m.c!==it.dest){m.c=it.dest;op({t:'upsert',tab:'Pantry',row:pRow(m)})}
    n=ensure(n,it.dest,st||'Anywhere');var li=rcOpen(n,false),staple=isSt(n);
    if(li){li.b=true;if(staple)li.prev=pantry[n]||0;op({t:'upsert',tab:'Grocery',row:{id:li.id,item:li.n,qty:li.q,store:li.s,bought:'yes',prev:li.prev==null?'':li.prev}});ticked++}
    if(staple)setCount(n,2);else bumpCount(n,it.qty);added++});
  var ks=Object.keys(mem);if(ks.length>800)ks.slice(0,ks.length-800).forEach(function(k){delete mem[k]});
  settings.rcmem=JSON.stringify(mem);op({t:'upsert',tab:'Settings',row:{key:'rcmem',value:settings.rcmem}});
  var row={id:nid(),date:rc.date||iso(today),store:String(rc.store||'').trim(),total:String(num(rc.total)),items:JSON.stringify(kept),who:me||''};
  LAST.Receipts=(LAST.Receipts||[]).concat([row]);op({t:'upsert',tab:'Receipts',row:row});ui.rc=null;
  toast('Saved. '+added+' to the pantry'+(fresh?' ('+fresh+' new)':'')+(spend?', '+spend+' spending only':'')+(ticked?', ticked '+ticked+' off the list':'')+(nocat?'. '+nocat+' still need a budget category':''))}});
document.addEventListener('change',function(e){var t=e.target,d=t.dataset||{};
  if(d.receipt&&t.files&&t.files[0]){var f=t.files[0];t.value='';scanReceipt(f);return}
});
document.addEventListener('input',function(e){var t=e.target,d=t.dataset||{};if(!ui.rc)return;
  if(d.rcp!==undefined){var ip=ui.rc.items[d.rcp];if(ip)ip.price=t.value}
  else if(d.rcf)ui.rc[d.rcf]=t.value});
