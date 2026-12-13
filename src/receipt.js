/* ---------- receipt scanner: snap a receipt, check what was read, add it to the pantry and tick the list ---------- */
function money(v){v=num(v);return '$'+v.toFixed(2)}
function rcRows(){return (LAST.Receipts||[]).slice().sort(function(a,b){return String(b.date+b.id).localeCompare(String(a.date+a.id))})}
function rcOpen(n,misc){n=String(n||'').trim().toLowerCase();return list.filter(function(i){return !i.b&&!!i.m===!!misc&&i.n.toLowerCase()===n})[0]}
function rcStore(s){s=String(s||'').trim().toLowerCase();return stores.filter(function(x){return x.toLowerCase()===s})[0]||''}
function rcDest(it){if(it.dest==='other')return 'Not tracked';return findM(it.name)?'Adds to pantry':'New pantry item'}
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
  var on=rc.items.filter(function(it){return it.on}).length;
  var rows=rc.items.map(function(it,i){var m=findM(it.name),li=it.dest!=='other'?rcOpen(m?m.n:it.name,false):rcOpen(it.name,true);
    return '<li class="row rcrow'+(it.on?'':' done')+'"><label class="chk"><input type="checkbox" data-act="rcon" data-i="'+i+'"'+(it.on?' checked':'')+' aria-label="Include '+h(it.name)+'"></label>'+
      '<span class="name"><input class="rcname" data-rc="'+i+'" value="'+h(it.name)+'" aria-label="Item name"'+(it.on?'':' disabled')+'><small>'+h(it.text)+(it.price?' · '+money(it.price):'')+'</small>'+
      '<span class="chips" style="margin-top:6px"><button class="chip'+(it.dest==='other'?'':' on')+'" data-act="rcdest" data-i="'+i+'"'+(it.on?'':' disabled')+'>'+h(rcDest(it))+'</button>'+
      (it.dest!=='other'&&!m&&it.on?'<select data-rcw="'+i+'" aria-label="Where it goes">'+opts(it.where,cats)+'</select>':'')+
      (li&&it.on?'<span class="tag">✓ on your list</span>':'')+'</span></span>'+
      '<span class="count"><button data-act="rcq" data-i="'+i+'" data-d="-1" aria-label="One less"'+(it.on?'':' disabled')+'>−</button><span>'+it.qty+'</span><button data-act="rcq" data-i="'+i+'" data-d="1" aria-label="One more"'+(it.on?'':' disabled')+'>+</button></span></li>'}).join('');
  return '<div class="card rcard"><h3>Check your receipt</h3><p class="muted" style="margin:-4px 0 10px">Fix a name or untick anything you don\'t want counted. Tap the blue tag to switch between the pantry and not tracked.</p>'+
    '<div class="rchead"><label class="full">Store<input data-rcf="store" value="'+h(rc.store)+'" autocomplete="off"></label><label>Date<input type="date" data-rcf="date" value="'+h(rc.date)+'"></label><label>Total<input data-rcf="total" inputmode="decimal" value="'+h(rc.total?num(rc.total).toFixed(2):'')+'"></label></div>'+
    '<ul class="rows">'+rows+'</ul>'+
    '<div class="acts" style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="primary" data-act="rcsave"'+(on?'':' disabled')+'>Add '+on+' item'+(on===1?'':'s')+'</button><button data-act="rccancel">Cancel</button></div></div>'}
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
        items:o.items.map(function(x){var m=findM(x.name);return {on:true,text:String(x.text||''),name:m?m.n:cap(x.name||x.text||'Item'),qty:Math.max(1,parseInt(x.qty,10)||1),price:num(x.price),dest:(m||x.track)?'pantry':'other',where:cats.indexOf(x.where)>-1?x.where:'Pantry'}})};
      render();window.scrollTo(0,0)})
    .catch(function(e){ui.rcBusy=false;ui.rcErr=e&&e.message&&e.message!=='Failed to fetch'?e.message:'Could not reach the app. Check your connection and try again.';render()})})}
Object.assign(A,{
rcon:function(d){var it=ui.rc&&ui.rc.items[d.i];if(it)it.on=!it.on},
rcq:function(d){var it=ui.rc&&ui.rc.items[d.i];if(it)it.qty=Math.max(1,it.qty+parseInt(d.d,10))},
rcdest:function(d){var it=ui.rc&&ui.rc.items[d.i];if(it)it.dest=it.dest==='other'?'pantry':'other'},
rccancel:function(){ui.rc=null},
rcdel:function(d){LAST.Receipts=(LAST.Receipts||[]).filter(function(r){return String(r.id)!==String(d.id)});op({t:'del',tab:'Receipts',key:d.id});toast('Receipt deleted')},
rcsave:function(){var rc=ui.rc;if(!rc)return;var added=0,ticked=0,fresh=0,st=rcStore(rc.store),kept=[];
  rc.items.forEach(function(it){if(!it.on)return;var n=String(it.name||'').trim();if(!n)return;kept.push([cap(n),it.qty,it.price]);
    if(it.dest==='other'){var mi=rcOpen(n,true);if(mi){mi.b=true;op({t:'upsert',tab:'Grocery',row:{id:mi.id,item:mi.n,qty:mi.q,store:mi.s,bought:'yes',prev:'',misc:'yes'}});ticked++}return}
    if(!findM(n))fresh++;n=ensure(n,it.where,st||'Anywhere');var li=rcOpen(n,false),staple=isSt(n);
    if(li){li.b=true;if(staple)li.prev=pantry[n]||0;op({t:'upsert',tab:'Grocery',row:{id:li.id,item:li.n,qty:li.q,store:li.s,bought:'yes',prev:li.prev==null?'':li.prev}});ticked++}
    if(staple)setCount(n,2);else bumpCount(n,it.qty);added++});
  var row={id:nid(),date:rc.date||iso(today),store:String(rc.store||'').trim(),total:String(num(rc.total)),items:JSON.stringify(kept),who:me||''};
  LAST.Receipts=(LAST.Receipts||[]).concat([row]);op({t:'upsert',tab:'Receipts',row:row});ui.rc=null;
  toast('Added '+added+' to the pantry'+(fresh?' ('+fresh+' new)':'')+(ticked?', ticked '+ticked+' off the list':''))}});
document.addEventListener('change',function(e){var t=e.target,d=t.dataset||{};
  if(d.receipt&&t.files&&t.files[0]){var f=t.files[0];t.value='';scanReceipt(f);return}
  if(d.rcw!==undefined&&ui.rc){var it=ui.rc.items[d.rcw];if(it)it.where=t.value;return}
  if(d.rc!==undefined&&ui.rc)softRender()});
document.addEventListener('input',function(e){var t=e.target,d=t.dataset||{};if(!ui.rc)return;
  if(d.rc!==undefined){var it=ui.rc.items[d.rc];if(it)it.name=t.value}
  else if(d.rcf)ui.rc[d.rcf]=t.value});
