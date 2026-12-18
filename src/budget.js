/* ---------- Budget: every receipt split by YNAB category (tax kept with each item), spending typed in by hand, totals by month ----------
   Tracking only, no limits. Main use: the bank shows "Costco $120"; open that receipt here and copy its split into YNAB.
   Stored in the Receipts tab: items is JSON [[name, qty, price, category, tax], ...]. Older receipts have only the first three. */
var BC_DEFAULT=['Food: Groceries - Weekly Meals/Planned','Food: Last Minute Grocery Trip','Food: Alcohol','Food: Dining Out','Food: Starbucks','Food: Snacks/Gas Station Food','Food: Special','Food: DnD/Party Food',
  'Transportation: Auto Gas','Transportation: Auto Care & Maintenance',
  'Monthly Expenses: Danny Personal Care','Monthly Expenses: Christina Personal Care','Monthly Expenses: Clothing','Monthly Expenses: Christina Work','Monthly Expenses: Danny Work',
  'Household: Kitchen/Cooking Supplies','Household: Household Supplies','Household: Mowing','Household: Home Care & Maintenance','Household: Home Furnishings','Household: House Cleaning',
  'Pets: Grooming','Pets: Doggy Day Care','Pets: Food/Litter/Toys','Pets: Vet Visits',
  'Medical: Prescriptions','Medical: Dentist','Medical: Medical',
  'Mutual Fun Money: Board/Card Games','Mutual Fun Money: Chess','Mutual Fun Money: Video Games','Mutual Fun Money: Books','Mutual Fun Money: Party Supplies','Mutual Fun Money: Events','Mutual Fun Money: Fishing','Mutual Fun Money: 3d Printing','Mutual Fun Money: Vacation Spending','Mutual Fun Money: Miscellaneous','Mutual Fun Money: Shit we didn\'t budget for',
  'Chess: TCA Stuff','Chess: Lenoir City Team Expenses','Chess: Tournament Rating Fees'].join('\n');
var BC_NONE='Uncategorized';
function bcList(){var seen={},out=[];String(settings.budgetcats||BC_DEFAULT).split(/\n/).forEach(function(l){l=l.trim();if(!l)return;var i=l.indexOf(':'),g=i>0?l.slice(0,i).trim():'Other',n=(i>0?l.slice(i+1):l).trim().slice(0,80);
  if(n&&!seen[n.toLowerCase()]){seen[n.toLowerCase()]=1;out.push({g:g,n:n})}});return out}
function bcNames(){return bcList().map(function(c){return c.n})}
function bcOk(n){return !!n&&bcNames().indexOf(n)>-1}
function bcGroup(n){var c=bcList().filter(function(x){return x.n===n})[0];return c?c.g:''}
function bcSel(attr,val,label){var gs=[],by={};bcList().forEach(function(c){if(!by[c.g]){by[c.g]=[];gs.push(c.g)}by[c.g].push(c.n)});
  var known=bcOk(val);
  return '<select class="bcsel'+(known?'':' unset')+'" '+attr+' aria-label="'+h(label||'Budget category')+'">'+
    '<option value=""'+(known?'':' selected')+'>'+(val&&!known?h(val)+' (not in your list)':'Pick a category')+'</option>'+
    gs.map(function(g){return '<optgroup label="'+h(g)+'">'+by[g].map(function(n){return '<option value="'+h(n)+'"'+(n===val?' selected':'')+'>'+h(n)+'</option>'}).join('')+'</optgroup>'}).join('')+'</select>'}
function cents(v){return Math.round(num(v)*100)/100}

/* Spread the receipt's tax over its items. Receipts mark taxed lines with a code (Walmart N/X, Costco A/E...) and print one tax
   line per code, so each tax line is shared by price among the items with that code. With no codes, it is shared by price over all items.
   If the tax total was changed by hand, every share is scaled to match it. Returns one tax amount per item, in cents that add up exactly. */
function taxSplit(items,taxes,total){var n=items.length,out=items.map(function(){return 0});total=cents(total);if(!n||!(total>0))return out;
  taxes=(taxes||[]).filter(function(x){return num(x.amount)>0});var sum=taxes.reduce(function(s,x){return s+num(x.amount)},0);
  if(!taxes.length||Math.abs(sum-total)>0.005){var k=sum>0?total/sum:0;taxes=k?taxes.map(function(x){return {code:x.code,amount:num(x.amount)*k}}):[{code:'',amount:total}]}
  var coded=items.some(function(it){return !!it.tg});
  taxes.forEach(function(t){var code=String(t.code||'').trim().toUpperCase(),mem=[];
    items.forEach(function(it,i){if(num(it.price)>0&&(code&&coded?String(it.tg||'').toUpperCase()===code:(!coded||it.tg)))mem.push(i)});
    if(!mem.length)items.forEach(function(it,i){if(num(it.price)>0)mem.push(i)});
    var base=mem.reduce(function(s,i){return s+num(items[i].price)},0);if(!base)return;
    mem.forEach(function(i){out[i]+=num(t.amount)*num(items[i].price)/base})});
  /* round to cents, putting the leftover cent or two on the biggest shares so the parts add up to the tax total */
  var r=out.map(function(v){return Math.floor(v*100+1e-6)}),left=Math.round(total*100)-r.reduce(function(s,v){return s+v},0),
    order=out.map(function(v,i){return [v*100-Math.floor(v*100+1e-6),i]}).sort(function(a,b){return b[0]-a[0]});
  for(var j=0;left>0&&j<order.length*3;j++){var ix=order[j%order.length][1];if(out[ix]>0){r[ix]++;left--}}
  return r.map(function(v){return v/100})}

function rItems(r){var a=[];try{a=JSON.parse(r.items||'[]')}catch(x){}
  return (Array.isArray(a)?a:[]).map(function(x){x=Array.isArray(x)?x:[];return {n:String(x[0]||''),q:Math.max(1,parseInt(x[1],10)||1),p:cents(x[2]),c:String(x[3]||''),t:cents(x[4])}})}
/* One receipt's split: [[category, amount with tax], ...] biggest first, plus anything on the total that is not in the items. */
function rSplit(r){var by={},sum=0;rItems(r).forEach(function(it){var c=it.c||BC_NONE;by[c]=cents((by[c]||0)+it.p+it.t);sum+=it.p+it.t});
  var rows=Object.keys(by).map(function(c){return [c,by[c]]}).sort(function(a,b){return b[1]-a[1]});
  return {rows:rows,rest:cents(num(r.total)-sum)}}
function bMonth(){return ui.bmo||iso(today).slice(0,7)}
function bMonthRows(mo){return rcRows().filter(function(r){return String(r.date).slice(0,7)===mo})}
function bMonthName(mo){var p=mo.split('-');return new Date(+p[0],+p[1]-1,1).toLocaleDateString('en-US',{month:'long',year:'numeric'})}
function bShift(mo,d){var p=mo.split('-'),t=new Date(+p[0],+p[1]-1+d,1);return t.getFullYear()+'-'+pad(t.getMonth()+1)}

function bTrip(r){var s=rSplit(r),n=rItems(r).length,open=ui.bopen===r.id;
  return '<li class="btrip"><button class="bthead" data-act="bopen" data-id="'+h(r.id)+'" aria-expanded="'+open+'"><span class="name">'+h(r.store||'Store')+'<br><small>'+h(r.date?fmtD(pDate(r.date)):'')+(n?' · '+n+' item'+(n===1?'':'s'):'')+'</small></span><b>'+money(r.total)+'</b></button>'+
    '<ul class="bsplit">'+s.rows.map(function(x){return '<li><span'+(x[0]===BC_NONE?' class="muted"':'')+'>'+h(x[0])+'</span><b>'+money(x[1])+'</b></li>'}).join('')+
    (Math.abs(s.rest)>=0.01?'<li class="muted"><span>'+(s.rest>0?'Not in the items (fees, missed lines)':'Items add up to more than the total')+'</span><b>'+money(s.rest)+'</b></li>':'')+'</ul>'+
    (open?'<div class="bitems"><ul class="rows">'+rItems(r).map(function(it){return '<li class="row"><span class="name">'+h(it.n||'Item')+(it.q>1?' ×'+it.q:'')+'<br><small>'+h(it.c||BC_NONE)+(it.t?' · tax '+money(it.t):'')+'</small></span><b>'+money(it.p+it.t)+'</b></li>'}).join('')+'</ul></div>':'')+
    '<div class="acts"><button class="sm" data-act="bopen" data-id="'+h(r.id)+'">'+(open?'Hide items':'Items')+'</button><button class="sm" data-act="bedit" data-id="'+h(r.id)+'">Change categories</button></div></li>'}

function bForm(){var be=ui.be,sum=0;be.lines.forEach(function(l){sum+=num(l.p)+num(l.t)});sum=cents(sum);
  var tot=be.total===''?sum:num(be.total),off=be.total!==''&&Math.abs(tot-sum)>=0.01;
  return '<div class="card bform"><h3>'+(be.id?'Change categories':'Add spending')+'</h3>'+
    (be.id?'':'<p class="muted" style="margin:-4px 0 10px">For a lost receipt, cash, or anything you did not scan. Add a line for each category if it was a mix.</p>')+
    '<div class="rchead"><label class="full">Store or place<input data-bef="store" value="'+h(be.store)+'" autocomplete="off" placeholder="Costco"></label><label>Date<input type="date" data-bef="date" value="'+h(be.date)+'"></label><label>Total<input data-bef="total" inputmode="decimal" value="'+h(be.total===''?'':num(be.total).toFixed(2))+'" placeholder="'+sum.toFixed(2)+'"></label></div>'+
    '<ul class="rows">'+be.lines.map(function(l,i){return '<li class="row bline"><input class="bln" data-bel="'+i+'" data-bek="n" value="'+h(l.n)+'" placeholder="What was it? (optional)" aria-label="Item">'+
      bcSel('data-bel="'+i+'" data-bek="c"',l.c,'Category for '+(l.n||'line '+(i+1)))+
      '<div class="blnum"><label>Amount<input data-bel="'+i+'" data-bek="p" inputmode="decimal" value="'+h(l.p===''?'':num(l.p).toFixed(2))+'"></label><label>Tax<input data-bel="'+i+'" data-bek="t" inputmode="decimal" value="'+h(l.t===''||!num(l.t)?'':num(l.t).toFixed(2))+'" placeholder="0.00"></label>'+
      (be.lines.length>1?'<button class="x" data-act="bldel" data-i="'+i+'" aria-label="Remove this line">×</button>':'')+'</div></li>'}).join('')+'</ul>'+
    '<p><button class="sm" data-act="bladd">+ Another line</button></p>'+
    (off?'<p class="muted" role="status">Lines add up to '+money(sum)+'. The total says '+money(tot)+'.</p>':'')+
    '<div class="acts">'+(be.id?(ui.bdel?'<button class="sm danger" data-act="bdel">Yes, delete it</button>':'<button class="sm" data-act="bdelask">Delete</button>'):'')+'<span style="flex:1"></span><button data-act="bcancel">Cancel</button><button class="primary" data-act="bsave">Save</button></div></div>'}

views.budget=function(){var mo=bMonth(),rows=bMonthRows(mo),by={},all=0;
  rows.forEach(function(r){var s=rSplit(r);s.rows.forEach(function(x){by[x[0]]=cents((by[x[0]]||0)+x[1])});if(Math.abs(s.rest)>=0.01)by['Not itemized']=cents((by['Not itemized']||0)+s.rest);all+=num(r.total)});
  var bycat=Object.keys(by).map(function(c){return [c,by[c]]}).sort(function(a,b){return b[1]-a[1]}),max=bycat.length?Math.max.apply(null,bycat.map(function(x){return Math.abs(x[1])})):1;
  var unset=rows.filter(function(r){return rItems(r).some(function(it){return !bcOk(it.c)})}).length;
  return '<h2>Budget</h2><p class="muted" style="margin-top:-4px">Every receipt, split by your YNAB categories with tax included. When the bank just says “Costco $120”, find it here and copy the split.</p>'+
    '<div class="bmonth"><button data-act="bmo" data-d="-1" aria-label="Previous month">‹</button><b>'+h(bMonthName(mo))+'</b><button data-act="bmo" data-d="1" aria-label="Next month"'+(mo>=iso(today).slice(0,7)?' disabled':'')+'>›</button></div>'+
    (ui.be?bForm():'<div class="chips" style="margin-bottom:12px"><button class="primary" data-act="badd">+ Add spending</button><button data-act="tab" data-t="groceries">📷 Scan a receipt</button>'+'</div>')+
    (unset?'<p class="banner" role="status">'+unset+' receipt'+(unset===1?' has':'s have')+' items with no category yet. Tap <b>Change categories</b> to sort them.</p>':'')+
    (rows.length?'<div class="card"><h3>Trips · '+money(all)+'</h3><ul class="btrips">'+rows.map(bTrip).join('')+'</ul></div>'+
      '<div class="card"><h3>'+h(bMonthName(mo).split(' ')[0])+' by category</h3><ul class="bbars">'+bycat.map(function(x){return '<li><span>'+h(x[0])+'</span><b>'+money(x[1])+'</b><i style="width:'+Math.max(2,Math.round(Math.abs(x[1])/max*100))+'%"></i></li>'}).join('')+'</ul>'+
      '<p class="muted" style="margin:8px 0 0">Only what you scanned or added here, so it will be less than YNAB.</p></div>'
      :'<div class="card"><p class="muted" style="margin:0">Nothing for '+h(bMonthName(mo))+' yet. Scan a receipt on the Shop tab or add spending here.</p></div>')+
    bxCard()+
    '<details class="flat"><summary>Edit categories</summary><div class="body"><p class="muted" style="margin-top:0">One per line, as Group: Category. These start as your YNAB spending categories. Renaming one here does not change receipts already saved.</p>'+
    '<textarea id="bc-t" rows="12" style="width:100%">'+h(String(settings.budgetcats||BC_DEFAULT))+'</textarea><p class="acts"><button data-act="bcreset">Back to the YNAB list</button><button class="primary" data-act="bcatsave">Save categories</button></p></div></details>'};

function bRowFrom(be){var lines=be.lines.filter(function(l){return num(l.p)||num(l.t)||String(l.n).trim()});
  var items=lines.map(function(l){return [cap(String(l.n||'').trim())||(l.c||'Spending'),Math.max(1,parseInt(l.q,10)||1),cents(l.p),bcOk(l.c)?l.c:'',cents(l.t)]}),
    sum=cents(items.reduce(function(s,x){return s+x[2]+x[4]},0));
  return {items:items,total:be.total===''?sum:cents(be.total)}}
Object.assign(A,{
bmo:function(d){ui.bmo=bShift(bMonth(),parseInt(d.d,10));ui.bopen=null},
bopen:function(d){ui.bopen=ui.bopen===d.id?null:d.id},
badd:function(){ui.bdel=false;ui.be={id:null,store:'',date:iso(today),total:'',who:me||'',lines:[{n:'',q:1,c:'',p:'',t:''}]};window.scrollTo(0,0)},
bedit:function(d){var r=byId(LAST.Receipts||[],d.id);if(!r)return;ui.bdel=false;
  ui.be={id:r.id,store:r.store||'',date:r.date||iso(today),total:num(r.total),who:r.who||'',lines:rItems(r).map(function(it){return {n:it.n,q:it.q,c:it.c,p:it.p,t:it.t}})};
  if(!ui.be.lines.length)ui.be.lines.push({n:'',q:1,c:'',p:num(r.total),t:''});window.scrollTo(0,0)},
bladd:function(){if(ui.be)ui.be.lines.push({n:'',q:1,c:ui.be.lines.length?ui.be.lines[ui.be.lines.length-1].c:'',p:'',t:''})},
bldel:function(d){if(ui.be&&ui.be.lines.length>1)ui.be.lines.splice(parseInt(d.i,10),1)},
bcancel:function(){ui.be=null;ui.bdel=false},
bdelask:function(){ui.bdel=true},
bdel:function(){var be=ui.be;if(!be||!be.id)return;A.rcdel({id:be.id});ui.be=null;ui.bdel=false},
bsave:function(){var be=ui.be;if(!be)return;var o=bRowFrom(be);
  if(!o.items.length&&!o.total){toast('Add an amount first');return}
  if(!o.items.length)o.items=[['Spending',1,o.total,'',0]];
  var row={id:be.id||nid(),date:/^\d{4}-\d{2}-\d{2}$/.test(be.date)?be.date:iso(today),store:cap(String(be.store||'').trim())||'Cash',total:String(o.total),items:JSON.stringify(o.items),who:be.who||me||''};
  /* remember the category for each named line, so the next scan of the same thing picks it */
  var mem=rcMem(),ch=0;o.items.forEach(function(x){if(!x[3])return;var k='n:'+rcKey(x[0]),r=mem[k]||{d:'spend',n:x[0]};if(r.b!==x[3]){r.b=x[3];rcPut(mem,k,r);ch++}});
  if(ch){settings.rcmem=JSON.stringify(mem);op({t:'upsert',tab:'Settings',row:{key:'rcmem',value:settings.rcmem}})}
  LAST.Receipts=(LAST.Receipts||[]).filter(function(r){return String(r.id)!==String(row.id)}).concat([row]);op({t:'upsert',tab:'Receipts',row:row});
  ui.bmo=row.date.slice(0,7);ui.be=null;ui.bopen=row.id;toast(be.id?'Saved':'Added '+money(o.total))},
bcatsave:function(){var t=$('#bc-t'),v=t?String(t.value).split(/\n/).map(function(l){return l.trim()}).filter(Boolean).join('\n'):'';if(!v)return;
  settings.budgetcats=v===BC_DEFAULT?'':v;op({t:'upsert',tab:'Settings',row:{key:'budgetcats',value:settings.budgetcats}});toast(bcList().length+' categories saved')},
bcreset:function(){settings.budgetcats='';op({t:'upsert',tab:'Settings',row:{key:'budgetcats',value:''}});var t=$('#bc-t');if(t)t.value=BC_DEFAULT;toast('Back to the YNAB list')},
budgetrangecsv:function(){var f=$('#bx-from'),t=$('#bx-to'),from=(f&&f.value)||bxFrom(),to=(t&&t.value)||bxTo();ui.bxFrom=from;ui.bxTo=to;
  if(from>to){var x=from;from=to;to=x}
  var rows=rcRows().filter(function(r){var d=String(r.date||'');return d>=from&&d<=to});
  if(!rows.length){toast('No purchases between '+fmtD(pDate(from))+' and '+fmtD(pDate(to)));return}
  saveFile('our-nest-purchases-'+from+'-to-'+to+'.csv',new Blob([bxCSV(rows)],{type:'text/csv'}));toast('Downloaded '+rows.length+' receipt'+(rows.length===1?'':'s'))},
bcsv:function(){var mo=bMonth(),out=[['Date','Store','Item','Qty','Price','Tax','Item total','Category','Category group','Receipt total']];
  bMonthRows(mo).slice().reverse().forEach(function(r){rItems(r).forEach(function(it){out.push([r.date,r.store,it.n,it.q,it.p.toFixed(2),it.t.toFixed(2),cents(it.p+it.t).toFixed(2),it.c||BC_NONE,bcGroup(it.c),num(r.total).toFixed(2)])});
    var s=rSplit(r);if(Math.abs(s.rest)>=0.01)out.push([r.date,r.store,'Not itemized',1,s.rest.toFixed(2),'0.00',s.rest.toFixed(2),'','',num(r.total).toFixed(2)])});
  saveFile('our-nest-spending-'+mo+'.csv',new Blob([toCSV(out)],{type:'text/csv'}))}});
document.addEventListener('input',function(e){var t=e.target,d=t.dataset||{};if(!ui.be)return;
  if(d.bef)ui.be[d.bef]=t.value;else if(d.bel!==undefined&&d.bek&&ui.be.lines[d.bel])ui.be.lines[d.bel][d.bek]=t.value});
document.addEventListener('change',function(e){var t=e.target,d=t.dataset||{};
  if(ui.rc&&(d.rcf==='tax'||d.rcf==='total'||d.rcp!==undefined)){softRender();return}
  if(ui.be&&(d.bef==='total'||(d.bel!==undefined&&d.bek))){if(d.bek)ui.be.lines[d.bel]&&(ui.be.lines[d.bel][d.bek]=t.value);softRender();return}
  if(d.rcc!==undefined&&ui.rc&&ui.rc.items[d.rcc]){ui.rc.items[d.rcc].cat=t.value;render();return}
  if(d.rcsplit!==undefined&&ui.rc&&t.value){var from=d.rcsplit;ui.rc.items.forEach(function(it){if(it.dest!=='skip'&&(it.cat||'')===from)it.cat=t.value});render();return}});

/* The receipt check screen: what this receipt comes to per category, with tax. Changing a category here moves every item in it. */
function rcSplitHTML(rc){var tx=rcTaxOf(rc),by={},order=[],sum=0;
  rc.items.forEach(function(it,i){if(it.dest==='skip')return;var c=bcOk(it.cat)?it.cat:'',v=num(it.price)+tx[i];if(!(c in by)){by[c]=0;order.push(c)}by[c]+=v;sum+=v});
  if(!order.length)return '';var off=cents(num(rc.total)-sum);
  return '<div class="rcsplit"><h4>By budget category</h4><ul>'+order.sort(function(a,b){return by[b]-by[a]}).map(function(c){return '<li>'+bcSel('data-rcsplit="'+h(c)+'"',c,'Change every '+(c||'uncategorized')+' item')+'<b>'+money(by[c])+'</b></li>'}).join('')+'</ul>'+
    (Math.abs(off)>=0.01?'<p class="muted">'+(off>0?money(off)+' of the total is in skipped lines or was not read. ':'The items come to '+money(-off)+' more than the total. ')+'Check the prices and the tax.</p>':'<p class="muted">Matches the receipt total. Changing a category here moves every item in it.</p>')+'</div>'}
function rcTaxOf(rc){return taxSplit(rc.items.map(function(it){return {price:num(it.price),tg:it.tg||''}}),rc.taxes,num(rc.tax))}

/* Download every purchase line (scanned receipts and spending added by hand) between two dates, one row per item. */
function bxFrom(){return ui.bxFrom||iso(today).slice(0,8)+'01'}
function bxTo(){return ui.bxTo||iso(today)}
function bxCSV(rows){var out=[['Date','Store','Item','Qty','Category','Category group','Price','Tax','Item total','Receipt total']];
  rows.slice().sort(function(a,b){return String(a.date+a.id).localeCompare(String(b.date+b.id))}).forEach(function(r){rItems(r).forEach(function(it){out.push([r.date,r.store,it.n,it.q,it.c||BC_NONE,bcGroup(it.c),it.p.toFixed(2),it.t.toFixed(2),cents(it.p+it.t).toFixed(2),num(r.total).toFixed(2)])});
    var s=rSplit(r);if(Math.abs(s.rest)>=0.01)out.push([r.date,r.store,'Not itemized',1,'','',s.rest.toFixed(2),'0.00',s.rest.toFixed(2),num(r.total).toFixed(2)])});
  return toCSV(out)}
function bxCard(){return '<div class="card"><h3>Download purchases</h3><p class="muted" style="margin:-4px 0 10px">Every item from your receipts and the spending you added, one row each, with its category, price and tax. Opens in Excel or Google Sheets.</p>'+
  '<div class="rchead"><label>From<input type="date" id="bx-from" data-ui="bxFrom" value="'+h(bxFrom())+'"></label><label>To<input type="date" id="bx-to" data-ui="bxTo" value="'+h(bxTo())+'"></label><label>&nbsp;<button class="primary" data-act="budgetrangecsv" style="min-height:40px">Download</button></label></div></div>'}
