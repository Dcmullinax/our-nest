/* ---------- recipe categories ----------
   Recipes tab column "category": Dinner, Lunch, Breakfast, Dessert or Other. Blank means Dinner,
   so recipes saved before categories existed show up under Dinner. Click actions are prefixed rcat. */
var RCATS=['Dinner','Lunch','Breakfast','Dessert','Other'];
function rcCat(c){c=String(c||'').trim().toLowerCase();return RCATS.filter(function(x){return x.toLowerCase()===c})[0]||'Dinner'}
function mealCat(m){return m==='b'?'Breakfast':m==='l'?'Lunch':'Dinner'}
function catMeal(c){return c==='Breakfast'?'b':c==='Lunch'?'l':'d'}
function recRow(r){return {id:r.id,name:r.n,note:r.note||'',lastCooked:r.last==null?'':iso(r.last),ingredients:r.ing.map(function(x){return x[0]+': '+x[1]}).join('; '),category:r.cat||'Dinner'}}
/* The tap-picker on the add and edit forms. */
function rcatPick(key){var cur=key==='new'?(ui.rcCat||'Dinner'):(ui.reCat||'Dinner');
  return '<p class="muted" style="margin:8px 0 4px">Category</p><div class="chips" role="group" aria-label="Recipe category">'+RCATS.map(function(c){var on=c===cur;return '<button type="button" class="chip'+(on?' on':'')+'" data-act="rcatset" data-k="'+key+'" data-c="'+c+'" aria-pressed="'+on+'">'+c+'</button>'}).join('')+'</div>'}
function rcatHit(r,q){return !q||r.n.toLowerCase().indexOf(q)>-1||r.ing.some(function(x){return String(x[0]).toLowerCase().indexOf(q)>-1})}
/* Recipes list: search box, then one collapsible section per category (closed until tapped; a search opens the ones with matches). */
function rcatList(card){var q=String(ui.rcq||'').trim().toLowerCase(),any=false;
  var secs=RCATS.map(function(c){var a=recipes.filter(function(r){return r.cat===c&&rcatHit(r,q)}).sort(function(x,y){return x.n.localeCompare(y.n)});if(!a.length)return '';any=true;
    var open=!!q||!!ui.rcopen[c]||a.some(function(r){return ui.redit===r.id});
    var head='<button class="psec'+(open?' open':'')+'" data-act="rcatsec" data-c="'+c+'" aria-expanded="'+open+'"><span class="pt">'+c+'</span><span class="muted">'+a.length+' recipe'+(a.length===1?'':'s')+'</span></button>';
    return open?head+'<div class="psecb">'+a.map(card).join('')+'</div>':head}).join('');
  return '<input id="rc-q" type="search" autocomplete="off" placeholder="Search recipes or ingredients" aria-label="Search recipes" value="'+h(ui.rcq||'')+'" style="width:100%;margin:0 0 12px">'+
    (any?secs:'<p class="muted">No recipes match "'+h(ui.rcq)+'". <button class="sm" data-act="rcatclear">Clear search</button></p>')}
/* Meal planner: the slot's own kind of recipe first, the rest tucked away. */
function rcatChips(m,chip,cur){var want=mealCat(m),mine=recipes.filter(function(r){return r.cat===want}),rest=recipes.filter(function(r){return r.cat!==want});
  var row=function(a){return a.slice().sort(function(x,y){return x.n.localeCompare(y.n)}).map(function(r){return chip('r:'+r.id,r.n)}).join('')};
  if(!mine.length)return rest.length?'<h5>Recipes</h5><div class="chips">'+row(rest)+'</div>':'';
  var inRest=rest.some(function(r){return cur==='r:'+r.id});
  return '<h5>'+want+' recipes</h5><div class="chips">'+row(mine)+'</div>'+(rest.length?'<details class="fz"'+(inRest?' open':'')+'><summary>Other recipes ('+rest.length+')</summary><div class="chips">'+row(rest)+'</div></details>':'')}
/* What can I make?: filter chips by category. */
function rcatCookChips(){var have=RCATS.filter(function(c){return recipes.some(function(r){return r.cat===c})});if(have.length<2)return '';var cur=ui.ckCat||'';
  return '<div class="chips" role="group" aria-label="Recipe category" style="margin:0 0 10px">'+[''].concat(have).map(function(c){var on=c===cur;return '<button class="chip'+(on?' on':'')+'" data-act="rcatcook" data-c="'+c+'" aria-pressed="'+on+'">'+(c||'All')+'</button>'}).join('')+'</div>'}
function freeSlot(m){var src=mealMap(m);for(var i=0;i<7;i++){var k=iso(addDays(today.getTime(),i));if(!src[k])return k}return null}
function slotWord(k,m){if(m==='d')return dayWord(k);var d=Math.round((pDate(k)-today.getTime())/DAY);return mealName(m).toLowerCase()+' '+(d===0?'today':d===1?'tomorrow':'on '+dnames[new Date(pDate(k)).getDay()])}
Object.assign(A,{
rcatset:function(d){if(RCATS.indexOf(d.c)<0)return;if(d.k==='new')ui.rcCat=d.c;else ui.reCat=d.c},
rcatsec:function(d){ui.rcopen[d.c]=!ui.rcopen[d.c]},
rcatclear:function(){ui.rcq=''},
rcatcook:function(d){ui.ckCat=d.c||''}
});
document.addEventListener('input',function(e){var t=e.target;if(t&&t.id==='rc-q'){ui.rcq=t.value;render()}});
