/* ---------- TV photos: add from a phone, remove, bring the old Drive photos over ---------- */
function phList(){return (LAST.photoInfo||[]).slice().reverse()}
function phDrive(){return LAST.drivePhotos||[]}
views.photos=function(){
  var all=phList(),dr=phDrive(),busy=ui.phBusy;
  var prog=busy?'<div class="banner" role="status" style="margin-top:12px"><strong>'+h(busy)+'</strong><br><small class="muted">Keep this screen open until it finishes.</small></div>':'';
  var err=ui.phErr?'<p class="muted" role="alert" style="margin:10px 0 0">'+h(ui.phErr)+'</p>':'';
  var drive=dr.length&&!busy?'<div class="card"><h3>Your Google Drive photos</h3><p class="muted" style="margin:-4px 0 10px">'+dr.length+' photo'+(dr.length===1?' is':'s are')+' still in the old Drive folder. Bring '+(dr.length===1?'it':'them')+' here with one tap.</p><button class="primary" data-act="phdrive">Bring over '+dr.length+' photo'+(dr.length===1?'':'s')+'</button></div>':'';
  var grid=all.length?'<div class="phgrid">'+all.map(function(p){var ask=ui.phDel===p.id;
      return '<figure class="ph'+(ask?' ask':'')+'"><img loading="lazy" alt="" src="/api/photo?id='+encodeURIComponent(p.id)+'&amp;s=t">'+
        (ask?'<div class="phask"><button class="sm danger" data-act="phrm" data-id="'+h(p.id)+'">Remove</button><button class="sm" data-act="phkeep">Keep</button></div>'
            :'<button class="x" data-act="phask" data-id="'+h(p.id)+'" aria-label="Remove this photo">×</button>')+
        (p.by&&NAMES[p.by]?'<figcaption>'+h(NAMES[p.by])+'</figcaption>':'')+'</figure>'}).join('')+'</div>'
    :'<p class="muted">No photos yet. Add a few and they start showing on the TV.</p>';
  return '<h2>TV photos</h2><p class="muted" style="margin-top:-4px">These rotate on the TV every 30 seconds. They stay private to the two of you.</p>'+
    '<div class="card"><label class="btn primary filebtn'+(busy?' off':'')+'"><input type="file" accept="image/*" multiple data-photos="1"'+(busy?' disabled':'')+' hidden>📷 Add photos</label>'+
    '<p class="muted" style="margin:10px 0 0">'+all.length+' photo'+(all.length===1?'':'s')+' on the TV. Pick as many as you like at once.</p>'+prog+err+'</div>'+
    drive+'<div class="card">'+grid+'</div>'+
    '<p style="margin-top:12px"><button data-act="tab" data-t="tv">Preview the TV screen</button></p>'};
/* Shrink on the phone first: big enough for a TV (1920 px on the long side), small enough to send quickly. */
function phShrink(img,max,q){var w=img.naturalWidth,ht=img.naturalHeight,k=Math.min(1,max/Math.max(w,ht)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(ht*k));var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
  var d=c.toDataURL('image/jpeg',q);return {b64:d.slice(d.indexOf(',')+1),w:c.width,h:c.height}}
function phLoad(src,done){var im=new Image();im.onload=function(){done(im)};im.onerror=function(){done(null)};im.src=src}
function phSend(im,srcId,done){
  var big=phShrink(im,1920,0.85);if(big.b64.length>2500000)big=phShrink(im,1600,0.75);
  var th=phShrink(im,480,0.72);
  fetch('/api/photo',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({img:big.b64,thumb:th.b64,w:big.w,h:big.h,src:srcId||''})})
    .then(function(r){if(r.status===401){location.href='/login';throw new Error('Signed out')}return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.error||'HTTP '+r.status);return j})})
    .then(function(){done('')},function(e){done(e.message||'failed')})}
function phRun(jobs,label){var n=jobs.length,i=0,bad=0,lastErr='';ui.phErr='';
  function step(){if(i>=n){ui.phBusy='';ui.phErr=bad?(bad===n?'Could not add '+(n===1?'that photo':'those photos')+'. '+lastErr:bad+' of '+n+' could not be added. '+lastErr):'';
      window.nestCall('getState').then(function(S){load(S);render();if(!bad)toast(n===1?'Photo added':n+' photos added')},function(){render()});return}
    ui.phBusy=label+' '+(i+1)+' of '+n+'…';render();
    jobs[i](function(e){if(e){bad++;lastErr=e}i++;step()})}
  step()}
function phFiles(files){var list=[].slice.call(files).filter(function(f){return /^image\//.test(f.type)||/\.(heic|heif|jpe?g|png|webp)$/i.test(f.name)});
  if(!list.length){ui.phErr='Those were not photos.';render();return}
  phRun(list.map(function(f){return function(done){var url=URL.createObjectURL(f);
    phLoad(url,function(im){URL.revokeObjectURL(url);if(!im)return done('One photo could not be opened.');phSend(im,'',done)})}}),'Adding photo')}
Object.assign(A,{
phask:function(d){ui.phDel=d.id},
phkeep:function(){ui.phDel=null},
phrm:function(d){var id=d.id;ui.phDel=null;
  LAST.photoInfo=(LAST.photoInfo||[]).filter(function(p){return p.id!==id});photos=photos.filter(function(x){return x!==id});photoOrder=photoOrder.filter(function(x){return x!==id});
  fetch('/api/photo?id='+encodeURIComponent(id),{method:'DELETE',credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);toast('Photo removed')})
    .catch(function(){toast('Could not remove that photo. Check your connection.');window.nestCall('getState').then(function(S){load(S);render()},function(){})})},
phdrive:function(){var ids=phDrive().slice();if(!ids.length)return;
  phRun(ids.map(function(id){return function(done){phLoad('/api/photo?drive='+encodeURIComponent(id),function(im){if(!im)return done('A Drive photo could not be opened.');phSend(im,id,done)})}}),'Bringing over photo')}});
document.addEventListener('change',function(e){var t=e.target,d=t.dataset||{};
  if(d.photos&&t.files&&t.files.length){var f=t.files;phFiles(f);t.value=''}});
