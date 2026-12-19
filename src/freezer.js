/* ---------- freezer ages, "use soon", and "What can I make?" ---------- */
/* Pantry.added / Prepped.added hold the date (YYYY-MM-DD) something went in. A count that goes from 0 to more
   stamps today; a count that hits 0 clears it. Adding more to something already there keeps the older date,
   because the oldest package is the one to use first. */
/* Months each kind keeps its best quality at 0°F, from the FoodSafety.gov cold storage chart.
   Frozen food stays safe past this; it just dries out and loses flavor. */
function fzLife(m){var n=(m.n||'').toLowerCase(),t=(m.t||'').toLowerCase();
  if(/bacon|hot ?dog|lunch meat|sandwich meat|deli|\bham\b/.test(n))return 2;
  if(/sausage|brat|kielbasa/.test(n))return 2;
  if(/ground|meatball|patt(y|ies)|burger/.test(n))return 4;
  if(/nugget|breaded|southern|crispy|popcorn chicken/.test(n)||/prepared|breakfast|lunch|side|dessert|snack/.test(t))return 4;
  if(/vegetable/.test(t)||/broccoli|corn|spinach|peas|carrot|green bean|vegetable|fruit|berr/.test(n))return 8;
  if(/bread|baked/.test(t)||/bread|\bbuns?\b|rolls?\b|biscuit|bagel|tortilla/.test(n))return 3;
  if(/fish|seafood/.test(t)||/fish|salmon|shrimp|tilapia|\bcod\b|tuna/.test(n))return 4;
  if(/chicken|turkey/.test(t+' '+n))return 9;
  if(/beef|pork|lamb|venison/.test(t)||/beef|pork|steak|roast|chop|ribs?\b|stew|butt|shoulder|brisket/.test(n))return 6;
  return 6}
var PREPLIFE=3;
function monthsOld(d){return (today.getTime()-d)/DAY/30.44}
function ageTxt(d){var days=Math.round((today.getTime()-d)/DAY);if(days<7)return 'new';if(days<30)return Math.round(days/7)+' wk';return Math.round(days/30.44)+' mo'}
function fzState(d,life){if(d==null)return '';var f=monthsOld(d)/life;return f>=1?'old':f>=.75?'soon':''}
function fzTag(d,life){if(d==null)return '';var s=fzState(d,life);return '<span class="tag'+(s==='old'?' out':s==='soon'?' low':'')+'" title="In the freezer since '+h(fmtD(d))+'">'+(s==='old'?'USE FIRST · ':s==='soon'?'USE SOON · ':'')+ageTxt(d)+'</span>'}
function inFreezer(){return master.filter(function(m){return m.c==='Freezer'&&(pantry[m.n]||0)>0})}
function frozenPrepped(){return prepped.filter(function(p){return p.where==='Freezer'&&p.q>0})}
/* Everything in the freezer with a date, oldest-for-its-kind first. */
function fzAll(){var a=inFreezer().filter(function(m){return m.d!=null}).map(function(m){var l=fzLife(m);return {k:'f',n:m.n,d:m.d,life:l,f:monthsOld(m.d)/l,q:pantry[m.n]||0}});
  frozenPrepped().filter(function(p){return p.d!=null}).forEach(function(p){a.push({k:'p',n:p.n,d:p.d,life:PREPLIFE,f:monthsOld(p.d)/PREPLIFE,q:p.q})});
  return a.sort(function(x,y){return y.f-x.f})}
function useSoon(){return fzAll().filter(function(x){return x.f>=.75})}
function undatedFz(){var a=inFreezer().filter(function(m){return m.d==null}).map(function(m){return {k:'f',n:m.n,t:m.t}});
  frozenPrepped().filter(function(p){return p.d==null}).forEach(function(p){a.push({k:'p',n:p.n,t:'Prepped meals'})});return a}
function ageTouch(n,before){var m=findM(n);if(!m)return;var q=pantry[m.n]||0;
  if(before<=0&&q>0){m.d=today.getTime();op({t:'set',tab:'Pantry',key:m.n,col:'added',value:iso(m.d)})}
  else if(q<=0&&m.d!=null){m.d=null;op({t:'set',tab:'Pantry',key:m.n,col:'added',value:''})}}

/* ---------- simple ideas for freezer meats ----------
   Each: the meat it fits, then [meal, other things it needs, how]. The freezer item itself is the main ingredient. */
var IDEAS=[
 [/breaded|nugget|southern/i,[['Crispy chicken sandwiches',['Buns','Lettuce'],'Bake per the bag, serve on buns with pickles or sauce.'],['Chicken and fries night',['Fries'],'Bake both on one sheet pan.']]],
 [/chicken thigh/i,[['Sheet-pan chicken thighs and potatoes',['Potatoes','Olive oil'],'Roast at 425°F about 35 min with chopped potatoes, oil, salt and pepper.'],['Chicken thigh rice bowls',['Rice','Teriyaki sauce'],'Brown the thighs, glaze with teriyaki, slice over rice.'],['Salsa chicken tacos',['Salsa','Tortillas'],'Slow cooker on low 6 hours with a jar of salsa, then shred.']]],
 [/chicken (breast|tender)/i,[['Chicken fajitas',['Bell peppers','Onion','Tortillas'],'Slice thin, sear with peppers and onion and fajita seasoning.'],['Chicken alfredo',['Pasta','Alfredo sauce'],'Cook sliced chicken, toss with pasta and sauce.'],['Baked chicken, rice and broccoli',['Rice','Broccoli'],'Bake at 400°F about 22 min; steam broccoli while the rice cooks.']]],
 [/chicken sausage/i,[['Chicken sausage sheet pan',['Potatoes','Broccoli'],'Slice and roast with veggies at 425°F about 25 min.'],['Chicken sausage pasta',['Pasta','Pasta sauce'],'Brown slices, stir into sauce over pasta.']]],
 [/ground beef/i,[['Tacos',['Taco shells','Cheese','Salsa'],'Brown the beef with taco seasoning.'],['Spaghetti with meat sauce',['Spaghetti','Pasta sauce'],'Brown the beef, simmer in the sauce 10 min.'],['Cheeseburger rice skillet',['Rice','Cheese'],'Brown beef, add rice and broth, simmer, top with cheese.']]],
 [/ground turkey/i,[['Turkey taco bowls',['Rice','Salsa','Cheese'],'Brown with taco seasoning, serve over rice.'],['Turkey chili',['Beans','Diced tomatoes'],'Brown, add beans, tomatoes and chili powder, simmer 30 min.']]],
 [/stew beef|beef stew/i,[['Beef stew',['Potatoes','Carrots','Beef broth'],'Slow cooker on low 8 hours.'],['Beef and broccoli',['Rice','Broccoli','Soy sauce'],'Sear thin pieces, add broccoli and sauce, serve over rice.']]],
 [/philly|cheesesteak/i,[['Philly cheesesteaks',['Sub rolls','Cheese','Onion'],'Cook the meat with onion, melt cheese on top, pile into rolls.']]],
 [/hamburger|patt(y|ies)|burger/i,[['Burgers and fries',['Buns','Cheese','Fries'],'Grill or pan-fry the patties, bake the fries.']]],
 [/meatball/i,[['Meatball subs',['Sub rolls','Pasta sauce','Cheese'],'Warm meatballs in sauce, top with cheese, broil 2 min.'],['Spaghetti and meatballs',['Spaghetti','Pasta sauce'],'Simmer meatballs in sauce 15 min.']]],
 [/pork shoulder|boston butt|pork butt/i,[['Pulled pork sandwiches',['BBQ sauce','Buns'],'Slow cooker on low 8 to 10 hours, shred, add sauce.'],['Pork carnitas tacos',['Tortillas','Onion','Salsa'],'Slow cook with orange juice and cumin, shred, crisp in a pan.']]],
 [/pork chop/i,[['Baked pork chops and potatoes',['Potatoes','Applesauce'],'Bake at 400°F about 20 min; applesauce on the side.'],['Ranch pork chops',['Ranch seasoning','Rice'],'Season with ranch mix, pan-sear, serve with rice.']]],
 [/ribs/i,[['Slow cooker BBQ ribs',['BBQ sauce'],'Low 7 to 8 hours, brush with sauce, broil 3 min.']]],
 [/brat/i,[['Brats with peppers and onions',['Buns','Bell peppers','Onion'],'Brown the brats, then simmer with sliced peppers and onion.'],['Brat and potato sheet pan',['Potatoes'],'Slice and roast at 425°F about 25 min.']]],
 [/sausage/i,[['Sausage and potato skillet',['Potatoes','Onion'],'Brown sausage, add diced potatoes, cover and cook 15 min.'],['Sausage pasta',['Pasta','Pasta sauce'],'Brown, stir into sauce over pasta.'],['Breakfast for dinner',['Eggs','Bread'],'Sausage, scrambled eggs and toast.']]],
 [/turkey bacon/i,[['Turkey bacon breakfast sandwiches',['Eggs','Bread','Cheese'],'Crisp the bacon, fry an egg, stack on toast.']]],
 [/bacon/i,[['BLTs',['Bread','Lettuce','Tomato'],'Crisp the bacon, toast the bread.'],['Breakfast for dinner',['Eggs','Bread'],'Bacon, eggs and toast.']]],
 [/turkey/i,[['Turkey and rice skillet',['Rice','Broccoli'],'Brown the turkey, stir in cooked rice and broccoli.']]]];
function ideasFor(n){for(var i=0;i<IDEAS.length;i++)if(IDEAS[i][0].test(n))return IDEAS[i][1];return null}
function words(s){return String(s).toLowerCase().split(/[^a-z]+/).filter(function(w){return w.length>1}).map(function(w){return w.length>3?w.replace(/ies$/,'y').replace(/oes$/,'o').replace(/([^s])s$/,'$1'):w})}
/* The pantry item that matches a plain name like "Broccoli" ("Steamed broccoli" counts). onHand: only things you have. */
var ALIAS={cheese:['cheddar','mozzarella','provolone','swiss','american','parmesan'],'bell pepper':['pepper']};
function likeItem(g,onHand){var al=ALIAS[String(g).toLowerCase()];if(al){for(var i=0;i<al.length;i++){var x=likeItem(al[i],onHand);if(x)return x}}var gw=words(g),best=null;if(!gw.length)return null;
  master.forEach(function(m){if(onHand&&!(pantry[m.n]>0))return;var mw=words(m.n);if(!gw.every(function(w){return mw.indexOf(w)>-1}))return;
    if(!best||m.n.length<best.n.length)best=m});return best}
function ideaHave(idea){var have=[],need=[];idea[1].forEach(function(g){var m=likeItem(g,true);if(m)have.push(m.n);else need.push(g)});return {have:have,need:need}}
/* Recipes ranked by how much of them you already have. */
function rankRecipes(only){var soon={};useSoon().forEach(function(x){soon[x.n.toLowerCase()]=1});
  return recipes.map(function(r){var ms=missing(r),hv=ms.filter(function(x){return !x.need}).length,uses=r.ing.filter(function(x){return soon[String(x[0]).toLowerCase()]}).map(function(x){return x[0]});
    return {r:r,ms:ms,have:hv,tot:ms.length,uses:uses,score:(ms.length?hv/ms.length:-1)+(uses.length?1:0)}})
  .filter(function(o){return !only||o.r.ing.some(function(x){return String(x[0]).toLowerCase()===only.toLowerCase()})})
  .sort(function(a,b){return b.score-a.score||a.r.n.localeCompare(b.r.n)})}
function freeDinner(){for(var i=0;i<7;i++){var k=iso(addDays(today.getTime(),i));if(!plan[k])return k}return null}
function dayWord(k){var d=Math.round((pDate(k)-today.getTime())/DAY);return d===0?'tonight':d===1?'tomorrow night':dnames[new Date(pDate(k)).getDay()]+' night'}
function useSoonCard(){var s=useSoon(),u=undatedFz().length,fz=inFreezer().length;if(!fz&&!frozenPrepped().length)return '';
  var body=s.length?'<ul class="rows">'+s.slice(0,3).map(function(x){return '<li class="row"><span class="name">'+h(x.n)+(x.k==='p'?' <small>prepped</small>':'')+'<br>'+fzTag(x.d,x.life)+'</span><button class="sm" data-act="cookfor" data-n="'+h(x.n)+'">Ideas</button></li>'}).join('')+'</ul>'+(s.length>3?'<p class="muted" style="margin:6px 0 0">And '+(s.length-3)+' more.</p>':'')
    :'<p class="muted" style="margin:0 0 8px">'+(u?'Nothing flagged yet. '+u+' freezer item'+(u===1?' has':'s have')+' no date, so tell me roughly how old '+(u===1?'it is':'they are')+'.':'Nothing needs using soon.')+'</p>';
  return '<div class="card"><h3>'+(s.length?'Use soon from the freezer':'Freezer')+'</h3>'+body+'<div class="acts" style="margin-top:8px"><button class="sm primary" data-act="cookfor" data-n="">What can I make?</button>'+(u&&s.length?'<button class="sm" data-act="fzdates">Date '+u+' more</button>':u?'<button class="sm" data-act="fzdates">Set freezer dates</button>':'')+'</div></div>'}
function tvUseSoon(){var s=useSoon();return s.length?'<div class="ln">Use soon: '+h(s.slice(0,3).map(function(x){return x.n}).join(', '))+'</div>':''}

views.cook=function(){var only=ui.cookFor||'',soon=useSoon(),un=undatedFz(),fz=inFreezer();
  var ages=[['New',0],['1 mo',1],['3 mo',3],['6+ mo',6]];
  var dates=un.length?'<details id="fzd"'+(ui.fzOpen?' open':'')+'><summary>How long has it been in the freezer? ('+un.length+' with no date)</summary><div class="body"><p class="muted" style="margin-top:0">A rough guess is fine. New things get a date on their own from now on.</p><ul class="rows">'+
    un.map(function(x){return '<li class="row rcrow"><span class="name">'+h(x.n)+' <small>'+h(x.t||'')+'</small></span><div class="chips rcpick" role="group" aria-label="How old '+h(x.n)+' is">'+ages.map(function(a){return '<button class="chip" data-act="fzage" data-k="'+x.k+'" data-n="'+h(x.n)+'" data-m="'+a[1]+'">'+a[0]+'</button>'}).join('')+'</div></li>'}).join('')+'</ul>'+(un.length>1?'<p class="muted" style="margin:12px 0 6px">Or set all '+un.length+' at once:</p><div class="chips rcpick">'+ages.map(function(a){return '<button class="chip" data-act="fzageall" data-m="'+a[1]+'">'+a[0]+'</button>'}).join('')+'</div>':'')+'</div></details>':'';
  var rr=rankRecipes(only).filter(function(o){return !ui.ckCat||o.r.cat===ui.ckCat}),recs=rr.map(function(o){var r=o.r,need=o.ms.filter(function(x){return x.need}).map(function(x){return x.n});
    return '<div class="card rec"><h4 style="margin:0">'+h(r.n)+'</h4><div class="muted">'+(!o.tot?'No ingredients saved yet':need.length?'Have '+o.have+' of '+o.tot+' · <span class="need">need '+h(need.slice(0,3).join(', '))+(need.length>3?' and more':'')+'</span>':'<span class="have">You have everything</span>')+(o.uses.length?' · uses '+h(o.uses.join(', '))+' (use soon)':'')+'</div>'+
      '<div class="acts"><button class="primary" data-act="cookplan" data-v="r:'+h(r.id)+'">Plan it</button>'+(need.length?'<button data-act="rmissing" data-id="'+h(r.id)+'">Add missing to list</button>':'')+'</div></div>'}).join('');
  var soonSet={};soon.forEach(function(x){soonSet[x.n]=1});
  var meats=fz.filter(function(m){return ideasFor(m.n)&&!/prepared|breakfast|lunch|side|dessert|snack/i.test(m.t||'')&&(!only||m.n.toLowerCase()===only.toLowerCase())}).sort(function(a,b){
    var fa=a.d!=null?monthsOld(a.d)/fzLife(a):-1,fb=b.d!=null?monthsOld(b.d)/fzLife(b):-1;return fb-fa||(pantry[b.n]||0)-(pantry[a.n]||0)});
  var shown=ui.cookAll||only?meats:meats.slice(0,6);
  var ideas=shown.map(function(m){var q=pantry[m.n]||0;return '<div class="card"><h4 style="margin:0 0 2px">'+h(m.n)+' <small class="muted" style="font-weight:400">'+q+' in the freezer'+(m.a?' · '+h(m.a):'')+'</small> '+fzTag(m.d,fzLife(m))+'</h4><ul class="rows">'+
    ideasFor(m.n).slice().sort(function(a,b){return ideaHave(a).need.length-ideaHave(b).need.length}).map(function(idea){var hv=ideaHave(idea),saved=isRecipeName(idea[0]);return '<li class="row rcrow"><span class="name"><b>'+h(idea[0])+'</b><br><small>'+h(idea[2])+'</small><br><small>'+(hv.have.length?'<span class="have">Have '+h(hv.have.join(', '))+'</span>':'')+(hv.have.length&&hv.need.length?' · ':'')+(hv.need.length?'<span class="need">Need '+h(hv.need.join(', '))+'</span>':'')+'</small></span>'+
      '<div class="acts" style="margin-top:6px"><button class="sm primary" data-act="cookplan" data-v="f:'+h(m.n)+'" data-note="'+h(idea[0])+'">Plan it</button>'+(saved?'<span class="muted" style="align-self:center">✓ In your recipes</span>':'<button class="sm" data-act="ideasave" data-n="'+h(m.n)+'" data-i="'+h(idea[0])+'">Save as a recipe</button>')+(hv.need.length?'<button class="sm" data-act="ideaneed" data-n="'+h(m.n)+'" data-i="'+h(idea[0])+'">Add needs to list</button>':'')+'</div></li>'}).join('')+'</ul></div>'}).join('');
  var other=fz.filter(function(m){return !ideasFor(m.n)&&soonSet[m.n]});
  return '<h2>Meals</h2>'+subnav()+'<p class="muted" style="margin:0 0 12px">From what\'s in your freezer and pantry. Things to use soon come first.</p>'+
    (only?'<div class="banner">Showing ideas for <b>'+h(only)+'</b> <button class="sm" data-act="cookfor" data-n="">Show everything</button></div>':'')+
    (!only&&soon.length?'<div class="banner warn"><strong>Use these soon</strong><div class="chips" style="margin-top:8px">'+soon.slice(0,8).map(function(x){return '<button class="chip" data-act="cookfor" data-n="'+h(x.n)+'">'+h(x.n)+' · '+ageTxt(x.d)+'</button>'}).join('')+'</div><small class="muted">Still safe to eat. Frozen food just loses flavor after a few months.</small></div>':'')+
    (!only?dates:'')+
    '<h3>Your recipes</h3>'+rcatCookChips()+(recs||'<p class="muted">'+(only?'None of your recipes use '+h(only)+' yet.':'No recipes yet.')+' Save one from the ideas below and it shows up here.</p>')+
    (ideas?'<h3>Ideas for your freezer meats</h3>'+ideas+(!only&&meats.length>6&&!ui.cookAll?'<p><button data-act="cookall">Show all '+meats.length+' meats</button></p>':''):'')+
    (other.length?'<h3>Also use soon</h3><div class="card"><ul class="rows">'+other.map(function(m){return '<li class="row"><span class="name">'+h(m.n)+'<br>'+fzTag(m.d,fzLife(m))+'</span><button class="sm" data-act="cookplan" data-v="f:'+h(m.n)+'">Plan it</button></li>'}).join('')+'</ul></div>':'')+
    '<p class="muted">Want your own dish here? <button class="sm" data-act="tab" data-t="recipes">Add a recipe</button></p>'};
function ideaFind(n,i){return (ideasFor(n)||[]).filter(function(x){return x[0]===i})[0]}
Object.assign(A,{
cookfor:function(d){ui.cookFor=d.n||'';ui.cookAll=false;go('cook')},
cookall:function(){ui.cookAll=true},
fzageall:function(d){undatedFz().forEach(function(x){A.fzage({k:x.k,n:x.n,m:d.m})});ui.fzOpen=false;toast('Freezer dates set')},
fzdates:function(){ui.cookFor='';ui.fzOpen=true;go('cook');setTimeout(function(){var e=$('#fzd');if(e){e.open=true;e.scrollIntoView({block:'start'})}},60)},
fzage:function(d){var t=addMonths(today.getTime(),-parseInt(d.m,10));ui.fzOpen=true;
  if(d.k==='p'){var p=prepped.filter(function(x){return x.n===d.n})[0];if(!p)return;p.d=t;op({t:'set',tab:'Prepped',key:p.n,col:'added',value:iso(t)})}
  else{var m=findM(d.n);if(!m)return;m.d=t;op({t:'set',tab:'Pantry',key:m.n,col:'added',value:iso(t)})}},
cookplan:function(d){var rn=d.note&&recipes.filter(function(r){return r.n.toLowerCase()===d.note.toLowerCase()})[0],v=rn?'r:'+rn.id:d.v,rc=v.indexOf('r:')===0?recById(v.slice(2)):null,m=rc?catMeal(rc.cat):'d',k=freeSlot(m);
  if(!k){toast('Every '+mealName(m).toLowerCase()+' this week is planned. Open Meals to swap one.');return}
  var p=pv(v);if(d.note&&!rn)p.note=d.note;setSlot(k,m,mkv(p));toast('Planned for '+slotWord(k,m)+(d.note?': '+d.note:''))},
ideasave:function(d){var idea=ideaFind(d.n,d.i);if(!idea||isRecipeName(idea[0]))return;
  var ing=[[d.n,1]].concat(idea[1].map(function(g){var m=likeItem(g,false);return [m?m.n:ensure(g),1]}));
  var r={id:nid(),n:idea[0],note:idea[2],ing:ing,last:null,cat:'Dinner'};recipes.push(r);
  op({t:'upsert',tab:'Recipes',row:recRow(r)});toast('Saved to your recipes. Edit it there any time.')},
ideaneed:function(d){var idea=ideaFind(d.n,d.i);if(!idea)return;var hv=ideaHave(idea);hv.need.forEach(function(g){var m=likeItem(g,false);addList(m?m.n:g,1)});toast('Added '+hv.need.length+' to the grocery list')}});
