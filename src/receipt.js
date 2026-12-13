/* ---------- receipt scanner: snap a receipt, check what was read, add it to the pantry and tick the list ---------- */
function money(v){v=num(v);return '$'+v.toFixed(2)}
function rcRows(){return (LAST.Receipts||[]).slice().sort(function(a,b){return String(b.date+b.id).localeCompare(String(a.date+a.id))})}
function rcOpen(n,misc){n=String(n||'').trim().toLowerCase();return list.filter(function(i){return !i.b&&!!i.m===!!misc&&i.n.toLowerCase()===n})[0]}
function rcStore(s){s=String(s||'').trim().toLowerCase();return stores.filter(function(x){return x.toLowerCase()===s})[0]||''}
var RCWHERE=[['Fridge','Fridge'],['Freezer','Freezer'],['Pantry','Pantry'],['Pets & home','Pets & home'],['Staples','Staples']];
function rcKey(x){return String(x||'').trim().toLowerCase().replace(/\s+/g,' ')}
function rcMem(){try{var o=JSON.parse(settings.rcmem||'{}');return o&&typeof o==='object'?o:{}}catch(x){return {}}}
function rcOk(d){return d==='spend'||d==='skip'||cats.indexOf(d)>-1}
function receiptCard(){
  var rc=ui.rc;
  if(rc)return receiptReview(rc);
  var mo=iso(today).slice(0,7),rows=rcRows(),mine=rows.filter(function(r){return String(r.date).slice(0,7)===mo}),spent=mine.reduce(function(s,r){return s+num(r.total)},0);
  var busy=ui.rcBusy?'<div class="banner" role="status" style="margin-top:10px"><strong>Reading your receipt…</strong><br><small class="muted">This takes about 10 to 20 seconds.</small></div>':'';
  var err=ui.rcErr?'<p class="muted" role="alert" style="margin:10px 0 0">'+h(ui.rcErr)+'</p>':'';
  var recent=rows.length?'<details style="margin-top:10px"><summary>Recent receipts</summary><div class="body"><ul class="rows">'+rows.slice(0,8).map(function(r){var n=0;try{n=JSON.parse(r.items||'[]').length}catch(x){}return '<li class="row"><span class="name">'+h(r.store||'Store')+' <small>'+h(r.date?fmtD(pDate(r.date)):'')+(n?' · '+n+' items':'')+'</small></span><b>'+money(r.total)+'</b><button class="x" data-act="rcdel" data-id="'+h(r.id)+'" aria-label="Delete this receipt">×</button></li>'}).join('')+'</ul></div></details>':'';
  return '<div class="card"><h3>Got a receipt?</h3><p class="muted" style="margin:-4px 0 10px">Snap it and the app adds what you bought to the pantry and ticks it off the list. You check it first.</p>'+
    '<label class="btn primary filebtn'+(ui.rcBusy?' off':'')+'"><input type="file" accept="image/*" data-receipt="1"'+(ui.rcBusy?' disabled':'')+' hidden>📷 Scan a receipt</label>'+
    (mine.length?'<p class="muted" style="margin:10px 0 0">This month: <b>'+money(spent)+'</b> over '+mine.length+' trip'+(mine.length===1?'':'s')+'</p>':'')+busy+err+recent+'</div>'}
function receiptReview(rc){
  var cnt={p:0,s:0,k:0};rc.items.forEach(function(it){if(it.dest==='skip')cnt.k++;else if(it.dest==='spend')cnt.s++;else cnt.p++});
  var rows=rc.items.map(function(it,i){var m=findM(it.name),skip=it.dest==='skip',li=skip?null:it.dest==='spend'?rcOpen(it.name,true):rcOpen(m?m.n:it.name,false),
      chip=function(v,lab){var on=it.dest===v;return '<button class="chip'+(on?' on':'')+'" data-act="rcdest" data-i="'+i+'" data-v="'+h(v)+'" aria-pressed="'+on+'">'+h(lab)+'</button>'};
    return '<li class="row rcrow'+(skip?' done':'')+'"><div class="rctop"><input class="rcname" data-rc="'+i+'" value="'+h(it.name)+'" aria-label="Item name"'+(skip?' disabled':'')+'>'+
      '<span class="count"><button data-act="rcq" data-i="'+i+'" data-d="-1" aria-label="One less '+h(it.name)+'"'+(skip?' disabled':'')+'>−</button><span>'+it.qty+'</span><button data-act="rcq" data-i="'+i+'" data-d="1" aria-label="One more '+h(it.name)+'"'+(skip?' disabled':'')+'>+</button></span></div>'+
      '<div class="rcmeta"><small>'+h(it.text)+'</small><label class="rcprice">$<input data-rcp="'+i+'" inputmode="decimal" value="'+h(it.price?num(it.price).toFixed(2):'')+'" aria-label="Price"'+(skip?' disabled':'')+'></label></div>'+
      '<div class="chips rcpick" role="group" aria-label="Where '+h(it.name)+' goes">'+RCWHERE.map(function(w){return chip(w[0],w[1])}).join('')+chip('spend','Spending only')+chip('skip','Skip')+'</div>'+
      '<div class="rcnote">'+(skip?'Left off this receipt.':it.dest==='spend'?'Counts in spending, not the pantry.':(m?'Adds '+it.qty+' to your '+h(m.n)+(m.c!==it.dest?' and moves it to '+h(it.dest):''):'New in your pantry, under '+h(it.dest))+'.')+(li?' <span class="tag">✓ on your list</span>':'')+'</div></li>'}).join('');
  var sum=[cnt.p?cnt.p+' to the pantry':'',cnt.s?cnt.s+' spending only':'',cnt.k?cnt.k+' skipped':''].filter(Boolean).join(' · ');
  return '<div class="card rcard"><h3>Check your receipt</h3><p class="muted" style="margin:-4px 0 10px">For each item, tap where it goes. Pick <b>Spending only</b> for things like a pet warmer, or <b>Skip</b> to leave it off. You can fix names, counts and prices too. Next time it remembers your choice.</p>'+
    '<div class="rchead"><label class="full">Store<input data-rcf="store" value="'+h(rc.store)+'" autocomplete="off"></label><label>Date<input type="date" data-rcf="date" value="'+h(rc.date)+'"></label><label>Total<input data-rcf="total" inputmode="decimal" value="'+h(rc.total?num(rc.total).toFixed(2):'')+'"></label></div>'+
    '<ul class="rows">'+rows+'</ul>'+
    '<p class="muted" style="margin:12px 0 0">'+h(sum)+'</p>'+
    '<div class="acts" style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="primary" data-act="rcsave">Save receipt</button><button data-act="rccancel">Cancel</button></div></div>'}
function shrinkPhoto(file,done){var url=URL.createObjectURL(file),img=new Image();
  img.onload=function(){var max=2400,w=img.naturalWidth,ht=img.naturalHeight,k=Math.min(1,max/Math.max(w,ht)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(ht*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);var d=c.toDataURL('image/jpeg',0.85);done(d.slice(d.indexOf(',')+1))};
  img.onerror=function(){URL.revokeObjectURL(url);done(null)};img.src=url}
function scanReceipt(file){ui.rcBusy=true;ui.rcErr='';render();
  shrinkPhoto(file,function(b64){
    if(!b64){ui.rcBusy=false;ui.rcErr='Could not open that photo. Try taking it again.';render();return}
    fetch('/api/receipt',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:b64,type:'image/jpeg',pantry:master.map(function(m){return m.n}),list:list.filter(function(i){return !i.b}).map(function(i){return i.n}),stores:stores.filter(function(s){return s!=='Anywhere'})})})
    .then(function(r){if(r.status===401){location.href='/login';throw new Error('Signed out')}return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.error||'Could not read that receipt. Try again.');return j.result})})
    .then(function(o){ui.rcBusy=false;var st=rcStore(o.store);
      ui.rc={store:st||cap(o.store||''),date:/^\d{4}-\d{2}-\d{2}$/.test(o.date||'')?o.date:iso(today),total:num(o.total),
        items:o.items.map(function(x){var mem=rcMem(),text=String(x.text||''),guess=findM(x.name),rem=mem['t:'+rcKey(text)]||mem['n:'+rcKey(x.name)];
          if(rem&&rem.n&&findM(rem.n))guess=findM(rem.n);
          var dest=rem&&rcOk(rem.d)?rem.d:guess?guess.c:x.track?(cats.indexOf(x.where)>-1?x.where:'Pantry'):'spend';
          return {text:text,name:guess?guess.n:cap(rem&&rem.n||x.name||text||'Item'),qty:Math.max(1,parseInt(x.qty,10)||1),price:num(x.price),dest:dest}})};
      render();window.scrollTo(0,0)})
    .catch(function(e){ui.rcBusy=false;ui.rcErr=e&&e.message&&e.message!=='Failed to fetch'?e.message:'Could not reach the app. Check your connection and try again.';render()})})}
Object.assign(A,{
rcq:function(d){var it=ui.rc&&ui.rc.items[d.i];if(it)it.qty=Math.max(1,it.qty+parseInt(d.d,10))},
rcdest:function(d){var it=ui.rc&&ui.rc.items[d.i];if(it&&rcOk(d.v))it.dest=d.v},
rccancel:function(){ui.rc=null},
rcdel:function(d){LAST.Receipts=(LAST.Receipts||[]).filter(function(r){return String(r.id)!==String(d.id)});op({t:'del',tab:'Receipts',key:d.id});toast('Receipt deleted')},
rcsave:function(){var rc=ui.rc;if(!rc)return;var added=0,ticked=0,fresh=0,spend=0,st=rcStore(rc.store),kept=[],mem=rcMem();
  rc.items.forEach(function(it){var n=String(it.name||'').trim();if(!n||!rcOk(it.dest))return;
    var r={d:it.dest,n:it.dest==='skip'?'':cap(n)};if(it.text)mem['t:'+rcKey(it.text)]=r;mem['n:'+rcKey(n)]=r;
    if(it.dest==='skip')return;kept.push([cap(n),it.qty,num(it.price)]);
    if(it.dest==='spend'){spend++;var mi=rcOpen(n,true);if(mi){mi.b=true;op({t:'upsert',tab:'Grocery',row:{id:mi.id,item:mi.n,qty:mi.q,store:mi.s,bought:'yes',prev:'',misc:'yes'}});ticked++}return}
    var m=findM(n);if(!m)fresh++;else if(m.c!==it.dest){m.c=it.dest;op({t:'upsert',tab:'Pantry',row:pRow(m)})}
    n=ensure(n,it.dest,st||'Anywhere');var li=rcOpen(n,false),staple=isSt(n);
    if(li){li.b=true;if(staple)li.prev=pantry[n]||0;op({t:'upsert',tab:'Grocery',row:{id:li.id,item:li.n,qty:li.q,store:li.s,bought:'yes',prev:li.prev==null?'':li.prev}});ticked++}
    if(staple)setCount(n,2);else bumpCount(n,it.qty);added++});
  var ks=Object.keys(mem);if(ks.length>500)ks.slice(0,ks.length-500).forEach(function(k){delete mem[k]});
  settings.rcmem=JSON.stringify(mem);op({t:'upsert',tab:'Settings',row:{key:'rcmem',value:settings.rcmem}});
  var row={id:nid(),date:rc.date||iso(today),store:String(rc.store||'').trim(),total:String(num(rc.total)),items:JSON.stringify(kept),who:me||''};
  LAST.Receipts=(LAST.Receipts||[]).concat([row]);op({t:'upsert',tab:'Receipts',row:row});ui.rc=null;
  toast('Saved. '+added+' to the pantry'+(fresh?' ('+fresh+' new)':'')+(spend?', '+spend+' spending only':'')+(ticked?', ticked '+ticked+' off the list':''))}});
document.addEventListener('change',function(e){var t=e.target,d=t.dataset||{};
  if(d.receipt&&t.files&&t.files[0]){var f=t.files[0];t.value='';scanReceipt(f);return}
  if(d.rc!==undefined&&ui.rc)softRender()});
document.addEventListener('input',function(e){var t=e.target,d=t.dataset||{};if(!ui.rc)return;
  if(d.rc!==undefined){var it=ui.rc.items[d.rc];if(it)it.name=t.value}
  else if(d.rcp!==undefined){var ip=ui.rc.items[d.rcp];if(ip)ip.price=t.value}
  else if(d.rcf)ui.rc[d.rcf]=t.value});
