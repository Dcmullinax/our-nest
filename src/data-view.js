/* ---------- import a spreadsheet, download a backup ---------- */
var TABCOLS={Pantry:['item','category','store','count','type','amount','added','lowAt','track'],Grocery:['id','item','qty','store','bought','prev','misc'],Recipes:['id','name','note','lastCooked','ingredients','category'],Dinners:['date','plan'],Prepped:['name','portions','where','added'],Chores:['id','name','frequency','doneOn'],Goals:['id','who','name','target','progress','period','periodStart'],Events:['id','date','time','place','who','name','repeat','label','kind','amount','pet','paid','autopay'],Upkeep:['id','task','everyMonths','lastDone','unit','pet'],Badges:['name','description','earned'],Settings:['key','value'],Receipts:['id','date','store','total','items','who'],Places:['id','name','lat','lon','r'],Projects:['id','name','rank','done','date','finished']};
var KINDS={groceries:{label:'Groceries',head:['Item','Qty','Store'],ex:[['Milk','1','Aldi'],['Dog food','1','Costco']]},
  pantry:{label:'Pantry & freezer',head:['Amount','Category','Description'],ex:[['2','Chicken','Chicken thighs'],['2 lb','Beef','Ground beef'],['','Vegetables','Steamed broccoli']]},
  events:{label:'Events',head:['Date','Time','Event','Where','Who','Repeat'],ex:[['2027-01-15','18:30','Dinner with friends','Loudon','Both','none']]}};
function csvCell(v){v=v==null?'':String(v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function toCSV(rows){return rows.map(function(r){return r.map(csvCell).join(',')}).join('\r\n')+'\r\n'}
function tabCSV(t){var c=TABCOLS[t];return toCSV([c].concat((LAST[t]||[]).map(function(r){return c.map(function(k){return r[k]})})))}
function saveFile(name,blob){var a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(u);a.remove()},1500)}
var CRC=(function(){var t=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(files){var now=new Date(),dd=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate(),enc=new TextEncoder(),parts=[],cen=[],off=0;files.forEach(function(f){var nm=enc.encode(f.name),d=enc.encode(f.text),cr=crc32(d),lh=new DataView(new ArrayBuffer(30));
  lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(12,dd,true);lh.setUint32(14,cr,true);lh.setUint32(18,d.length,true);lh.setUint32(22,d.length,true);lh.setUint16(26,nm.length,true);
  var ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(14,dd,true);ch.setUint32(16,cr,true);ch.setUint32(20,d.length,true);ch.setUint32(24,d.length,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
  parts.push(lh.buffer,nm,d);cen.push(ch.buffer,nm);off+=30+nm.length+d.length});
  var size=cen.reduce(function(s,p){return s+(p.byteLength)},0),end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,size,true);end.setUint32(16,off,true);
  return new Blob(parts.concat(cen,[end.buffer]),{type:'application/zip'})}
function pAmt(v){v=String(v||'').trim();var lv=v.toLowerCase();
  if(v==='')return {k:1,a:''};if(lv==='have')return {k:2,a:''};if(lv==='low')return {k:1,a:''};if(/^(out|0)$/.test(lv))return {k:0,a:''};
  if(/^\d+(\.\d+)?$/.test(v)){var n=Math.round(parseFloat(v));return {k:n<1&&parseFloat(v)>0?1:n,a:''}}
  return {k:1,a:v}}
function pantryFromCSV(txt){var rows=parseCSV(txt);if(!rows.length)return [];var hd=rows[0].map(function(x){return x.trim().toLowerCase()});
  var f=function(re){for(var i=0;i<hd.length;i++)if(re.test(hd[i]))return i;return -1};
  var hasH=hd.some(function(x){return /^(item|name|description|amount|qty|quantity|count|category|store|where|location)$/.test(x)});
  var ix=hasH?{n:f(/^(item|name|description)$/),k:f(/^(amount|count|qty|quantity|have)$/),c:f(/^(category|type|kind)$/),w:f(/^(where|location|place)$/),s:f(/^store$/)}:{k:0,c:1,n:2,w:-1,s:-1};
  if(hasH)rows=rows.slice(1);
  var lc=function(arr,v){return arr.filter(function(x){return x.toLowerCase()===v.toLowerCase()})[0]||''};
  return rows.map(function(r){var g=function(i){return i>=0&&r[i]!=null?String(r[i]).trim():''};var n=g(ix.n);if(!n)return null;
    var cat=g(ix.c),w=lc(cats,g(ix.w))||lc(cats,cat),t=lc(cats,cat)?'':cat,am=pAmt(g(ix.k));
    return {n:cap(n),w:w,t:t,s:lc(stores,g(ix.s)),k:am.k,a:am.a}}).filter(Boolean)}
function rowsFromCSV(txt,kind){if(kind==='pantry')return pantryFromCSV(txt);var rows=parseCSV(txt);if(!rows.length)return [];var hd=rows[0].map(function(x){return x.trim().toLowerCase()});
  var f=function(re,d){for(var i=0;i<hd.length;i++)if(re.test(hd[i]))return i;return d};var hasH=hd.some(function(x){return /^(item|name|qty|quantity|store|category|count)$/.test(x)});
  var ix={n:hasH?f(/^(item|name)$/,0):0,q:hasH?f(/^(qty|quantity|amount)$/,-1):1,s:hasH?f(/^store$/,-1):2};
  if(hasH)rows=rows.slice(1);
  return rows.map(function(r){var g=function(i){return i>=0&&r[i]!=null?String(r[i]).trim():''};var n=g(ix.n);if(!n)return null;
    var st=stores.filter(function(s){return s.toLowerCase()===g(ix.s).toLowerCase()})[0]||'';
    return {n:n,q:Math.max(1,parseInt(g(ix.q),10)||1),s:st}}).filter(Boolean)}
function locCSV(loc){var a=master.filter(function(m){return m.c===loc&&(pantry[m.n]||0)>0}).sort(function(x,y){return (x.t||'~').localeCompare(y.t||'~')||x.n.localeCompare(y.n)});
  return toCSV([['Amount','Category','Description']].concat(a.map(function(m){var q=pantry[m.n]||0;return [m.a&&q===1?m.a:String(q),m.t||'',m.n]})))}
views.data=function(){var p=ui.dimp,K=KINDS[ui.dkind],pv='';
if(p&&p.rows.length)pv='<div class="banner" style="margin-top:10px"><strong>'+p.rows.length+' '+(p.kind==='events'?'events':'items')+' found</strong> in '+h(p.name)+'<br><small class="muted">'+p.rows.slice(0,4).map(function(r){return h(r.n)+(p.kind==='events'?' ('+h(fmtD(r.t))+')':'')}).join(', ')+(p.rows.length>4?', and more':'')+'</small><div class="acts" style="display:flex;gap:8px;margin-top:8px"><button class="primary" data-act="ddo">Add them</button><button data-act="dcancel">Cancel</button></div></div>';
return '<h2>Import and backup</h2>'+
'<h3>Import from a spreadsheet</h3><div class="card"><p class="muted" style="margin-top:0">Fill in a Google Sheet or Excel file, then save it as .csv (Sheets: File, Download, CSV) and pick it here. Items already on the list are updated, not doubled.</p>'+
'<div class="chips" style="margin-bottom:10px">'+Object.keys(KINDS).map(function(k){return '<button class="chip'+(ui.dkind===k?' on':'')+'" data-act="dkind" data-k="'+k+'" aria-pressed="'+(ui.dkind===k)+'">'+KINDS[k].label+'</button>'}).join('')+'</div>'+
(ui.dkind==='pantry'?'<p class="muted" style="margin:0 0 8px">Columns: Amount, Category, Description (the same as your freezer sheet). A blank amount counts as 1. Amounts like "2 lb" count as 1 package and keep the "2 lb" note. Category is your own grouping, like Chicken or Beef.</p><div class="inline" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><label class="muted" for="d-loc">Items go in</label><select id="d-loc" data-ui="dloc">'+opts(ui.dloc,cats)+'</select><button class="sm" data-act="dloccsv">Download the current '+h(ui.dloc.toLowerCase())+' list</button></div><label class="muted" style="display:flex;gap:8px;align-items:center;margin:0 0 10px"><input type="checkbox" data-ui="dfull"'+(ui.dfull?' checked':'')+'> This sheet is everything in the '+h(ui.dloc.toLowerCase())+'. Set anything not on it to 0.</label>':'<p class="muted" style="margin:0 0 8px">Columns: '+K.head.join(', ')+'.')+(ui.dkind==='events'?' Dates like 2027-01-15 or 1/15/2027.':'')+'</p>'+
'<p style="margin:0 0 10px"><button class="sm" data-act="dtemplate">Download a blank '+K.label.toLowerCase()+' sheet</button></p>'+
'<input type="file" accept=".csv,.txt,text/csv" data-dimport="1" aria-label="Choose a .csv file">'+(ui.dmsg?'<p class="muted" style="margin:8px 0 0">'+h(ui.dmsg)+'</p>':'')+pv+'</div>'+
'<h3>Download a backup</h3><div class="card"><p class="muted" style="margin-top:0">Saves your lists as spreadsheet files (.csv) that open in Google Sheets or Excel.</p>'+
'<p style="margin:0 0 10px"><button class="primary" data-act="dzip">Download everything (.zip)</button></p><div class="chips">'+[['Grocery','Groceries'],['Pantry','Pantry'],['Events','Events'],['Recipes','Recipes'],['Dinners','Dinners'],['Chores','Chores'],['Upkeep','Upkeep']].map(function(t){return '<button class="chip" data-act="dcsv" data-t="'+t[0]+'">'+t[1]+'</button>'}).join('')+'</div></div>'+
'<p style="margin-top:16px" class="muted">'+(me?'Signed in as '+NAMES[me]+'. ':'')+'<a href="/login?switch=1" class="muted">Switch person</a> · <a href="/logout" class="muted">Sign out of this device</a></p>'};
function stamp(){return iso(today)}
Object.assign(A,{
dkind:function(d){ui.dkind=d.k;ui.dimp=null;ui.dmsg=''},
dpantry:function(){ui.dkind='pantry';ui.dimp=null;ui.dmsg='';go('data')},
dloccsv:function(){saveFile('our-nest-'+ui.dloc.toLowerCase().replace(/[^a-z]+/g,'-')+'-'+stamp()+'.csv',new Blob([locCSV(ui.dloc)],{type:'text/csv'}))},
dcancel:function(){ui.dimp=null;ui.dmsg=''},
dtemplate:function(){var K=KINDS[ui.dkind];saveFile('our-nest-'+ui.dkind+'-template.csv',new Blob([toCSV([K.head].concat(K.ex))],{type:'text/csv'}))},
dcsv:function(d){saveFile('our-nest-'+d.t.toLowerCase()+'-'+stamp()+'.csv',new Blob([tabCSV(d.t)],{type:'text/csv'}))},
dzip:function(){saveFile('our-nest-backup-'+stamp()+'.zip',zip(Object.keys(TABCOLS).map(function(t){return {name:t+'.csv',text:tabCSV(t)}})));toast('Backup downloaded')},
ddo:function(){var p=ui.dimp;if(!p)return;var add=0,upd=0,zero=0,seen={};p.loc=ui.dloc;p.full=!!ui.dfull;
  if(p.kind==='events'){var w=ui.imWho,tg=ui.imTag;ui.imWho='Both';ui.imTag='';ui.pending={name:p.name,items:p.rows};A.doimport();ui.imWho=w;ui.imTag=tg;ui.dmsg=ui.importMsg;ui.importMsg='';ui.dimp=null;return}
  p.rows.forEach(function(r){
    if(p.kind==='groceries'){addList(r.n,r.q,r.s||null);add++;return}
    var m=findM(r.n),loc=r.w||p.loc;seen[r.n.toLowerCase()]=1;
    if(m){m.c=loc;if(r.s)m.s=r.s;m.t=r.t;m.a=r.a;if(!(pantry[m.n]>0)&&r.k>0)m.d=today.getTime();if(r.k<=0)m.d=null;pantry[m.n]=r.k;op({t:'upsert',tab:'Pantry',row:pRow(m)});upd++}
    else{m={n:r.n,c:loc,s:r.s||'Anywhere',t:r.t,a:r.a,d:r.k>0?today.getTime():null};master.push(m);pantry[m.n]=r.k;op({t:'upsert',tab:'Pantry',row:pRow(m)});add++}});
  if(p.kind==='pantry'&&p.full)master.forEach(function(m){if(m.c===p.loc&&!seen[m.n.toLowerCase()]&&(pantry[m.n]||0)>0){pantry[m.n]=0;m.a='';m.d=null;op({t:'upsert',tab:'Pantry',row:pRow(m)});zero++}});
  ui.dimp=null;ui.dmsg=p.kind==='groceries'?'Added '+add+' items to the grocery list.':'Added '+add+' new items, updated '+upd+(zero?', set '+zero+' used-up items to 0':'')+'.';toast(ui.dmsg)}});
document.addEventListener('change',function(e){var t=e.target;if(!(t.dataset&&t.dataset.dimport&&t.files&&t.files[0]))return;var f=t.files[0],r=new FileReader(),kind=ui.dkind;
  r.onload=function(){try{var txt=String(r.result),rows=kind==='events'?itemsFromCSV(txt):rowsFromCSV(txt,kind);ui.dimp=rows.length?{kind:kind,name:f.name,rows:rows}:null;ui.dmsg=rows.length?'':'Nothing found in that file. Check the columns.'}catch(x){ui.dimp=null;ui.dmsg='Could not read that file.'}render()};
  r.onerror=function(){ui.dmsg='Could not read that file.';render()};r.readAsText(f)});
