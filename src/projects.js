/* ---------- Ongoing projects: big house jobs on the Chores tab, six steps each, #1 shows on the TV ---------- */
var PSTEPS=['Research and plan','Save up and shop for materials','Pick a date','Prepare the space','Do the project','Clean up'];
var PIDEAS=['Clean the garage','Pull the carpet out of the bedroom','Redo the floor in the office','Add a deck to the side of the house','Master bathroom remodel'];
function pAll(){return (LAST.Projects||[]).filter(function(p){return p.id&&p.name})}
function pDone(p){var o={};String(p.done||'').split(',').forEach(function(x){x=parseInt(x,10);if(x>=1&&x<=PSTEPS.length)o[x]=1});return o}
function pCount(p){return Object.keys(pDone(p)).length}
function pNext(p){var d=pDone(p);for(var i=1;i<=PSTEPS.length;i++)if(!d[i])return i;return 0}
function pOpen(){return pAll().filter(function(p){return !p.finished}).sort(function(a,b){return num(a.rank,999)-num(b.rank,999)||String(a.id).localeCompare(String(b.id))})}
function pById(id){return pAll().filter(function(p){return String(p.id)===String(id)})[0]||null}
function pWhen(p){var t=pDate(p.date);return t==null?'Date TBD':fmtD(t)+(new Date(t).getFullYear()!==today.getFullYear()?' '+new Date(t).getFullYear():'')}
function pSave(p){op({t:'upsert',tab:'Projects',row:{id:p.id,name:p.name,rank:String(p.rank||''),done:p.done||'',date:p.date||'',finished:p.finished||''}})}
/* Number the open projects 1, 2, 3… in their current order and save any that moved. */
function pRenumber(list){list.forEach(function(p,i){if(String(p.rank)!==String(i+1)){p.rank=String(i+1);pSave(p)}})}
function pBar(p){var n=pCount(p),pct=Math.round(n/PSTEPS.length*100);return '<div class="bar" style="margin:6px 0 0" role="progressbar" aria-label="Steps done" aria-valuenow="'+n+'" aria-valuemin="0" aria-valuemax="'+PSTEPS.length+'"><i style="width:'+pct+'%"></i></div>'}
function pStatus(p){var nx=pNext(p);return nx?'Step '+nx+' of '+PSTEPS.length+': '+PSTEPS[nx-1]:'All six steps done'}

function projectsHTML(){var open=pOpen(),fin=pAll().filter(function(p){return p.finished}).sort(function(a,b){return String(b.finished).localeCompare(String(a.finished))}),
  have={};pAll().forEach(function(p){have[p.name.toLowerCase()]=1});
  var ideas=PIDEAS.filter(function(x){return !have[x.toLowerCase()]});
  var rows=open.map(function(p,i){var on=ui.proj===p.id;
    return '<li class="prow'+(on?' on':'')+'"><div class="ptop"><span class="prank" aria-label="Number '+(i+1)+'">'+(i+1)+'</span>'+
      '<button class="pname" data-act="popen" data-id="'+h(p.id)+'" aria-expanded="'+on+'"><b>'+h(p.name)+'</b><small>'+h(pStatus(p))+' · '+h(pWhen(p))+'</small></button>'+
      (i?'<button class="x pup" data-act="pup" data-id="'+h(p.id)+'" aria-label="Move '+h(p.name)+' up">↑</button>':'<span class="tag">On the TV</span>')+'</div>'+pBar(p)+
      (on?pDetail(p,i):'')+'</li>'}).join('');
  return '<h3>Ongoing projects</h3><div class="card pcard">'+
    (open.length?'<p class="muted" style="margin:0 0 4px">Big jobs for both of you, in order. Number 1 shows on the TV. Tap one to check off its steps.</p><ul class="rows plist">'+rows+'</ul>'
      :'<p class="muted" style="margin:0">No projects yet. Add a big job below, like cleaning the garage or a bathroom remodel. Each one gets six steps to check off, and number 1 shows on the TV.</p>')+
    '<form class="inline" data-form="proj" style="margin-top:12px"><label class="grow">New project<input id="pj-n" required maxlength="80" autocomplete="off" placeholder="e.g. Paint the guest room"></label><button class="primary">Add</button></form>'+
    (ideas.length?'<div class="chips pideas" role="group" aria-label="Add one of your ideas"><span class="npl">Or tap one of your ideas:</span>'+ideas.map(function(x){return '<button class="chip" data-act="pidea" data-n="'+h(x)+'">+ '+h(x)+'</button>'}).join('')+'</div>':'')+
    (fin.length?'<details style="margin-top:12px"><summary>Finished projects ('+fin.length+')</summary><div class="body"><ul class="rows">'+fin.map(function(p){var t=pDate(p.finished);
      return '<li class="row"><span class="name">🎉 '+h(p.name)+(t!=null?' <small class="muted">done '+h(fmtD(t))+' '+new Date(t).getFullYear()+'</small>':'')+'</span><button class="sm" data-act="preopen" data-id="'+h(p.id)+'">Reopen</button></li>'}).join('')+'</ul></div></details>':'')+
    '</div>'}
function pDetail(p,i){var d=pDone(p),all=pCount(p)===PSTEPS.length,del=ui.pdel===p.id;
  return '<div class="pdet"><ul class="rows psteps">'+PSTEPS.map(function(s,k){var n=k+1,on=!!d[n];
    return '<li class="row'+(on?' done':'')+'"><label class="chk"><input type="checkbox" data-act="pstep" data-id="'+h(p.id)+'" data-n="'+n+'"'+(on?' checked':'')+'><span class="name">'+n+'. '+h(s)+'</span></label>'+
      (n===3?'<label class="pdate"><span class="sr">Project date</span><input type="date" data-pdate="'+h(p.id)+'" value="'+h(pDate(p.date)==null?'':iso(pDate(p.date)))+'"></label>':'')+'</li>'}).join('')+'</ul>'+
    (all?'<div class="banner pwin"><strong>All six steps done!</strong> <button class="primary sm" data-act="pfinish" data-id="'+h(p.id)+'">Mark it finished 🎉</button></div>':'')+
    '<div class="pacts">'+(i?'<button class="sm" data-act="ptop" data-id="'+h(p.id)+'">Make it number 1</button>':'')+
    (del?'<span class="muted">Remove this project?</span><button class="sm danger" data-act="projrm" data-id="'+h(p.id)+'">Remove</button><button class="sm" data-act="pdelno">Keep it</button>'
       :'<button class="sm" data-act="pdelask" data-id="'+h(p.id)+'">Remove</button>')+'</div></div>'}

/* TV: the number 1 project, for a little inspiration. */
function tvProject(){var p=pOpen()[0];if(!p)return '';
  return '<div class="tvproj"><div>✨ Next big project: <b>'+h(p.name)+'</b></div><div class="ln">'+h(pStatus(p))+(pDate(p.date)!=null?' · '+h(pWhen(p)):'')+'</div></div>'}

function pAdd(n){n=cap(String(n||'').trim().slice(0,80));if(!n)return;
  if(pAll().some(function(p){return p.name.toLowerCase()===n.toLowerCase()&&!p.finished})){toast(n+' is already on the list');return}
  var open=pOpen(),p={id:nid(),name:n,rank:String(open.length+1),done:'',date:'',finished:''};
  LAST.Projects=(LAST.Projects||[]).concat([p]);pSave(p);toast(n+' added'+(open.length?' as number '+(open.length+1):' and it shows on the TV'))}
Object.assign(A,{
popen:function(d){ui.proj=ui.proj===d.id?null:d.id;ui.pdel=null},
pidea:function(d){pAdd(d.n)},
pstep:function(d){var p=pById(d.id);if(!p)return;var o=pDone(p),n=+d.n;if(o[n])delete o[n];else o[n]=1;
  p.done=Object.keys(o).map(Number).sort(function(a,b){return a-b}).join(',');pSave(p);
  if(pCount(p)===PSTEPS.length)toast('Every step is done. Mark it finished when you\'re ready.')},
pup:function(d){var a=pOpen(),i=-1;a.forEach(function(p,k){if(String(p.id)===String(d.id))i=k});if(i<1)return;var t=a[i];a[i]=a[i-1];a[i-1]=t;pRenumber(a)},
ptop:function(d){var a=pOpen(),p=pById(d.id);if(!p)return;a=[p].concat(a.filter(function(x){return x!==p}));pRenumber(a);toast(p.name+' is number 1 and shows on the TV')},
pfinish:function(d){var p=pById(d.id);if(!p)return;p.finished=iso(today);pSave(p);ui.proj=null;pRenumber(pOpen());toast('Nice work! '+p.name+' is finished 🎉')},
preopen:function(d){var p=pById(d.id);if(!p)return;p.finished='';p.rank=String(pOpen().length+1);pSave(p);toast(p.name+' is back on the list')},
pdelask:function(d){ui.pdel=d.id},
pdelno:function(){ui.pdel=null},
projrm:function(d){var p=pById(d.id);if(!p)return;LAST.Projects=(LAST.Projects||[]).filter(function(x){return x!==p});op({t:'del',tab:'Projects',key:p.id});ui.pdel=null;ui.proj=null;pRenumber(pOpen());toast(p.name+' removed')}
});
F.proj=function(){var x=$('#pj-n');pAdd(x?x.value:'');if(x)x.value=''};
/* Picking a date on step 3 saves it and checks that step. */
document.addEventListener('change',function(e){var t=e.target;if(!t.dataset||t.dataset.pdate===undefined)return;var p=pById(t.dataset.pdate);if(!p)return;
  p.date=t.value||'';if(p.date){var o=pDone(p);o[3]=1;p.done=Object.keys(o).map(Number).sort(function(a,b){return a-b}).join(',')}
  pSave(p);t.blur();render();commit()});
