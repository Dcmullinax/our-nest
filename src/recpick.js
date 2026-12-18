/* ---------- Recipe maker: pick ingredients from the pantry, and swap ones you don't have ---------- */
/* The add and edit forms keep their ingredient list in ui.ring ([name, count, section-for-new-items]).
   ui.ringKey says which form it belongs to ('new' or 'e:'+recipe id). Names match pantry names, so
   "you have everything", Add missing to list and What can I make? keep working. */

/* Common swaps: [what the recipe calls for, [[things to use instead], how much, what changes]] */
var SUBS=[
 [/buttermilk/i,[[['Milk','Lemon juice'],'1 cup milk + 1 tbsp lemon juice per cup. Let it sit 5 minutes.','Same tang, a little thinner'],[['Milk','Vinegar'],'1 cup milk + 1 tbsp vinegar per cup. Let it sit 5 minutes.','Same tang, a little thinner'],[['Yogurt'],'3/4 cup yogurt + 1/4 cup milk per cup','Thicker and tangier']]],
 [/sour cream/i,[[['Greek yogurt'],'Same amount','Tangier and lighter'],[['Yogurt'],'Same amount','Tangier and thinner'],[['Cream cheese'],'Same amount, stir in a splash of milk','Richer, less tangy']]],
 [/greek yogurt|^yogurt$/i,[[['Sour cream'],'Same amount','Richer, a little less tangy'],[['Cream cheese'],'Same amount, thinned with milk','Richer, less tangy']]],
 [/heavy (whipping )?cream|whipping cream/i,[[['Half and half'],'Same amount','Lighter. Will not whip'],[['Milk','Butter'],'3/4 cup milk + 1/4 cup melted butter per cup','Rich enough for sauces and baking. Will not whip'],[['Evaporated milk'],'Same amount','A bit sweeter. Will not whip']]],
 [/half (and|&) half/i,[[['Milk','Heavy cream'],'Half milk, half cream','Tastes the same'],[['Milk','Butter'],'1 cup milk + 1 tbsp melted butter per cup','Slightly thinner']]],
 [/evaporated milk/i,[[['Milk'],'Same amount','Thinner, less sweet'],[['Half and half'],'Same amount','Richer']]],
 [/cream cheese/i,[[['Greek yogurt'],'Same amount','Tangier, less rich'],[['Sour cream'],'Same amount','Thinner, tangier']]],
 [/^milk$|whole milk|2% milk/i,[[['Half and half'],'Half the amount + water to make up the rest','Tastes the same'],[['Evaporated milk'],'Half the amount + water to make up the rest','A little sweeter'],[['Almond milk'],'Same amount','Slightly nutty'],[['Oat milk'],'Same amount','Slightly sweet']]],
 [/^butter$|unsalted butter|salted butter/i,[[['Margarine'],'Same amount','Less buttery'],[['Vegetable oil'],'3/4 the amount','No butter taste. Baked goods come out flatter'],[['Olive oil'],'3/4 the amount','Fruity taste. Best for cooking, not sweets'],[['Coconut oil'],'Same amount','Light coconut taste']]],
 [/vegetable oil|canola oil|^oil$/i,[[['Olive oil'],'Same amount','Fruitier. Fine for cooking'],[['Butter'],'Same amount, melted','Richer, browns faster'],[['Applesauce'],'Same amount (baking only)','Sweeter and cakier']]],
 [/olive oil/i,[[['Vegetable oil'],'Same amount','Milder taste'],[['Butter'],'Same amount','Richer, burns at high heat']]],
 [/^eggs?$/i,[[['Applesauce'],'1/4 cup per egg (baking only)','Sweeter, denser'],[['Banana'],'1/4 cup mashed per egg (baking only)','Tastes like banana'],[['Flaxseed'],'1 tbsp ground + 3 tbsp water per egg, wait 5 minutes','Nutty, denser']]],
 [/brown sugar/i,[[['Sugar','Molasses'],'1 cup sugar + 1 tbsp molasses','Tastes the same'],[['Sugar'],'Same amount','Less caramel taste, crisper cookies'],[['Maple syrup'],'3/4 the amount, use a little less other liquid','Maple taste']]],
 [/^sugar$|white sugar|granulated sugar/i,[[['Brown sugar'],'Same amount','Caramel taste, softer and moister'],[['Honey'],'3/4 the amount, use 3 tbsp less liquid per cup','Sweeter, browns faster'],[['Maple syrup'],'3/4 the amount, use 3 tbsp less liquid per cup','Maple taste']]],
 [/honey/i,[[['Maple syrup'],'Same amount','Maple taste, a bit thinner'],[['Sugar'],'1 1/4 cups sugar + 1/4 cup more liquid per cup','Less floral']]],
 [/maple syrup/i,[[['Honey'],'Same amount','Floral, a little sweeter'],[['Brown sugar'],'1 cup brown sugar + 1/4 cup water per cup','Caramel taste']]],
 [/self.rising flour/i,[[['Flour','Baking powder','Salt'],'1 cup flour + 1 1/2 tsp baking powder + 1/4 tsp salt','Tastes the same']]],
 [/bread flour/i,[[['Flour'],'Same amount','Softer, less chewy']]],
 [/^flour$|all.purpose flour/i,[[['Bread flour'],'Same amount','Chewier'],[['Whole wheat flour'],'Swap up to half the flour','Nuttier and denser']]],
 [/cornstarch|corn starch/i,[[['Flour'],'2 tbsp flour per 1 tbsp cornstarch','Sauce looks less glossy']]],
 [/baking powder/i,[[['Baking soda','Cream of tartar'],'1/4 tsp baking soda + 1/2 tsp cream of tartar per tsp','Tastes the same']]],
 [/bread ?crumbs|panko/i,[[['Crackers'],'Same amount, crushed','Saltier, crunchier'],[['Oats'],'Same amount','Chewier, heartier'],[['Cornflakes'],'Same amount, crushed','Crunchy, a little sweet']]],
 [/chicken (broth|stock)/i,[[['Vegetable broth'],'Same amount','Lighter'],[['Bouillon'],'1 cube or 1 tsp + 1 cup water per cup','Saltier'],[['Beef broth'],'Same amount','Deeper and darker']]],
 [/beef (broth|stock)/i,[[['Chicken broth'],'Same amount','Lighter'],[['Bouillon'],'1 cube or 1 tsp + 1 cup water per cup','Saltier']]],
 [/vegetable (broth|stock)/i,[[['Chicken broth'],'Same amount','Richer'],[['Bouillon'],'1 cube or 1 tsp + 1 cup water per cup','Saltier']]],
 [/white wine/i,[[['Chicken broth','Lemon juice'],'Same amount of broth + 1 tsp lemon juice per cup','Less fruity']]],
 [/red wine/i,[[['Beef broth','Vinegar'],'Same amount of broth + 1 tbsp vinegar per cup','Less fruity']]],
 [/lemon juice/i,[[['Lime juice'],'Same amount','Lime taste'],[['Vinegar'],'Half the amount','Sharper, no citrus']]],
 [/lime juice/i,[[['Lemon juice'],'Same amount','Lemon taste']]],
 [/vinegar/i,[[['Lemon juice'],'Same amount','Citrus taste']]],
 [/garlic powder/i,[[['Garlic'],'1 clove per 1/8 tsp','Stronger, fresher']]],
 [/garlic/i,[[['Garlic powder'],'1/8 tsp per clove','Milder, less bite'],[['Minced garlic'],'1/2 tsp per clove','Tastes about the same']]],
 [/onion powder/i,[[['Onion'],'1 small onion per tbsp, chopped fine','Fresher, adds texture']]],
 [/green onion|scallion/i,[[['Onion'],'Half the amount, chopped fine','Stronger'],[['Chives'],'Same amount','Milder']]],
 [/onion/i,[[['Onion powder'],'1 tbsp per medium onion','No crunch, milder'],[['Shallot'],'Same amount','Milder, a little sweet'],[['Green onion'],'Same amount','Milder, fresher']]],
 [/ground beef|hamburger/i,[[['Ground turkey'],'Same amount, add a little oil','Leaner, milder'],[['Ground chicken'],'Same amount, add a little oil','Leaner, milder'],[['Ground pork'],'Same amount','Richer, a little sweeter'],[['Sausage'],'Same amount','Saltier, already seasoned']]],
 [/ground turkey/i,[[['Ground beef'],'Same amount','Richer, more fat to drain'],[['Ground chicken'],'Same amount','About the same']]],
 [/ground chicken/i,[[['Ground turkey'],'Same amount','About the same'],[['Ground beef'],'Same amount','Richer, more fat to drain']]],
 [/chicken breast/i,[[['Chicken thighs'],'Same amount, cook a few minutes longer','Juicier, richer'],[['Chicken tenders'],'Same amount, cook a little less','About the same'],[['Pork chops'],'Same amount','Different meat, similar cook']]],
 [/chicken thigh/i,[[['Chicken breast'],'Same amount, cook a little less','Leaner, can dry out'],[['Chicken tenders'],'Same amount, cook a little less','Leaner']]],
 [/tomato paste/i,[[['Ketchup'],'Same amount','Sweeter, tangier'],[['Tomato sauce'],'3 times the amount, cook it down','Milder']]],
 [/tomato sauce/i,[[['Tomato paste'],'1/3 paste + 2/3 water','Tastes the same'],[['Crushed tomatoes'],'Same amount','Chunkier'],[['Marinara'],'Same amount','Already seasoned']]],
 [/diced tomatoes|canned tomatoes|crushed tomatoes/i,[[['Rotel'],'Same amount','A little spicy'],[['Tomato sauce'],'Same amount','Smoother'],[['Tomatoes'],'About 3 fresh per can, chopped','Fresher, thinner']]],
 [/marinara|spaghetti sauce|pasta sauce/i,[[['Tomato sauce','Italian seasoning'],'Same amount of sauce + 1 tsp seasoning per cup','Simpler taste'],[['Crushed tomatoes','Italian seasoning'],'Same amount + 1 tsp seasoning per cup','Chunkier']]],
 [/ketchup/i,[[['Tomato sauce','Sugar','Vinegar'],'1 cup sauce + 2 tbsp sugar + 1 tbsp vinegar','Close to the same'],[['Bbq sauce'],'Same amount','Smoky, sweeter']]],
 [/mayo/i,[[['Greek yogurt'],'Same amount','Tangier, lighter'],[['Sour cream'],'Same amount','Tangier']]],
 [/soy sauce/i,[[['Worcestershire sauce'],'Same amount','Less salty, tangier'],[['Coconut aminos'],'Same amount','Sweeter, less salty']]],
 [/worcestershire/i,[[['Soy sauce'],'Same amount','Saltier, less tangy']]],
 [/italian seasoning/i,[[['Oregano','Basil'],'Half oregano, half basil','Close to the same'],[['Oregano'],'Same amount','More oregano-forward']]],
 [/taco seasoning/i,[[['Chili powder','Cumin','Garlic powder'],'Per packet: 1 tbsp chili powder + 1 tsp cumin + 1/2 tsp garlic powder + salt','Close to the same']]],
 [/chili powder/i,[[['Paprika','Cumin'],'Half paprika, half cumin, pinch of cayenne','Less heat'],[['Taco seasoning'],'Same amount','Saltier']]],
 [/fresh (basil|parsley|cilantro|oregano|thyme|rosemary|dill)/i,[[['$1'],'1 tsp dried per 1 tbsp fresh','Less bright']]],
 [/cream of (mushroom|chicken|celery)/i,[[['Butter','Flour','Milk'],'Per can: 3 tbsp butter + 3 tbsp flour + 1 1/4 cups milk, cooked till thick','Milder, fresher']]],
 [/parmesan/i,[[['Romano'],'Same amount','Saltier, sharper'],[['Asiago'],'Same amount','Nuttier']]],
 [/cheddar/i,[[['Colby jack'],'Same amount','Milder'],[['Monterey jack'],'Same amount','Milder, melts smoother'],[['Mozzarella'],'Same amount','Much milder, stretchy']]],
 [/mozzarella/i,[[['Provolone'],'Same amount','A little sharper'],[['Monterey jack'],'Same amount','Tangier']]],
 [/sweet potato/i,[[['Potatoes'],'Same amount','Not sweet, starchier']]],
 [/potato/i,[[['Sweet potatoes'],'Same amount','Sweeter'],[['Instant mashed potatoes'],'1 cup flakes per potato (mash recipes only)','Smoother, softer']]],
 [/^rice$|white rice|brown rice/i,[[['Quinoa'],'Same amount, cooks in 15 minutes','Nuttier'],[['Cauliflower rice'],'Same amount','Lighter, veggie taste'],[['Orzo'],'Same amount','Softer']]],
 [/pasta|spaghetti|penne|noodle|macaroni/i,[[['Pasta'],'Any shape, same amount','Same taste'],[['Rice'],'Same amount','Different texture']]],
 [/tortilla/i,[[['Bread'],'Same number of servings','Softer, thicker']]],
 [/broccoli|green beans|peas|corn|carrots|spinach|zucchini/i,[[['Mixed vegetables'],'Same amount','Different veggies, same idea']]]
];
function subsFor(g){for(var i=0;i<SUBS.length;i++){var m=String(g).match(SUBS[i][0]);if(m)return SUBS[i][1].map(function(s){return [s[0].map(function(x){return x==='$1'?'Dried '+m[1]:x}),s[1],s[2]]})}return []}
/* Each swap with the pantry item for every part, and whether you have them all. */
function swapOpts(g){var own=String(g).toLowerCase();return subsFor(g).map(function(s){var items=s[0].map(function(x){var have=likeItem(x,true),any=have||likeItem(x,false);return {want:x,n:any?any.n:cap(x),have:!!have}}).filter(function(x){return x.n.toLowerCase()!==own});
  return {items:items,amt:s[1],taste:s[2],all:items.length&&items.every(function(x){return x.have})}}).filter(function(o){return o.items.length}).sort(function(a,b){return (b.all?1:0)-(a.all?1:0)})}
/* Other things you have from the same pantry section, for anything the list doesn't cover. */
function sameSec(g){var m=findM(g),c=m?m.c:null;if(!c)return [];return master.filter(function(x){return x.c===c&&x.n!==m.n&&(pantry[x.n]||0)>0}).map(function(x){return x.n}).sort().slice(0,12)}
/* The swap box: tap one to use it. ctx is 'e' (the form being edited) or 'c|<recipe id>' (a saved recipe). */
function swapHTML(g,i,ctx){var o=swapOpts(g),others=sameSec(g);
  return '<div class="pick rswap"><p style="margin:0 0 8px"><b>Swap '+h(g)+' for…</b></p>'+
    (o.length?o.slice(0,4).map(function(s,k){return '<button type="button" class="rsopt'+(s.all?'':' no')+'" data-act="rpswapgo" data-c="'+h(ctx)+'" data-i="'+i+'" data-k="'+k+'"><b>'+h(s.items.map(function(x){return x.n}).join(' + '))+'</b>'+(s.all?' <span class="have">you have it</span>':' <span class="need">buy '+h(s.items.filter(function(x){return !x.have}).map(function(x){return x.n}).join(', '))+'</span>')+'<small>'+h(s.amt)+'</small><small><i>'+h(s.taste)+'</i></small></button>'}).join('')
      :'<p class="muted" style="margin:0 0 6px">No usual swap for this one.</p>')+
    (others.length?'<h5>Or use something else you have</h5><div class="chips">'+others.map(function(n){return '<button type="button" class="chip" data-act="rpswapgo" data-c="'+h(ctx)+'" data-i="'+i+'" data-n="'+h(n)+'">'+h(n)+'</button>'}).join('')+'</div>':'')+
    '<div class="acts" style="margin-top:10px"><button type="button" class="sm" data-act="rpswap" data-c="" data-i="">Never mind</button></div></div>'}
/* Turns a pick into [names] and a line for the note. */
function swapPick(g,d){if(d.n)return {names:[d.n],note:''};var s=swapOpts(g)[parseInt(d.k,10)];if(!s)return null;return {names:s.items.map(function(x){return x.n}),note:'Swap: '+g+' → '+s.items.map(function(x){return x.n}).join(' + ')+' ('+s.amt.replace(/\.$/,'')+'. '+s.taste+')'}}
function swapInto(ing,i,names){var q=ing[i][1],add=names.map(function(n,k){return [n,k?1:q]}).filter(function(x){return !ing.some(function(y,j){return j!==i&&y[0].toLowerCase()===x[0].toLowerCase()})});ing.splice.apply(ing,[i,1].concat(add))}

function ringFor(key,ing,name,note){if(ui.ringKey===key)return;ui.ringKey=key;ui.ring=(ing||[]).map(function(x){return [x[0],x[1]]});ui.rpq='';ui.rpsw=null;ui.rpaste=false;if(key!=='new'){ui.reN=name||'';ui.reD=note||''}}
function ringHas(n){n=n.toLowerCase();for(var i=0;i<ui.ring.length;i++)if(ui.ring[i][0].toLowerCase()===n)return i;return -1}
function ringAdd(n,c){var m=findM(n);n=m?m.n:cap(n);if(!n||ringHas(n)>-1)return;ui.ring.push([n,1,c||null])}
function rpSec(){if(ui.rpsec)return ui.rpsec;var c=cats.filter(function(c){return master.some(function(m){return m.c===c})});return c[0]||'Fridge'}
function stockTag(n){var m=findM(n);if(!m)return '<small class="muted">new</small>';var q=pantry[n]||0;return m.k==='level'?'<small class="'+(q?'have':'need')+'">'+stLabel(q)+'</small>':'<small class="'+(q?'have':'need')+'">have '+q+'</small>'}

/* The ingredient part of the add and edit forms. */
function ringHTML(){var r=ui.ring,q=(ui.rpq||'').trim().toLowerCase(),sec=rpSec();
  var list=r.length?'<ul class="rows ring">'+r.map(function(x,i){var lvl=isSt(x[0]),out=!(pantry[x[0]]>0);
    return '<li class="row"><span class="name">'+h(x[0])+' '+stockTag(x[0])+'</span>'+
      (lvl?'':'<span class="count"><button type="button" data-act="rpqty" data-i="'+i+'" data-d="-1" aria-label="Fewer '+h(x[0])+'">−</button><b>'+x[1]+'</b><button type="button" data-act="rpqty" data-i="'+i+'" data-d="1" aria-label="More '+h(x[0])+'">+</button></span>')+
      '<button type="button" class="sm'+(out&&findM(x[0])?' primary':'')+'" data-act="rpswap" data-c="e" data-i="'+i+'">Swap</button>'+
      '<button type="button" class="x" data-act="rpdel" data-i="'+i+'" aria-label="Take '+h(x[0])+' out">×</button></li>'+
      (ui.rpsw===i?'<li class="pmenu">'+swapHTML(x[0],i,'e')+'</li>':'')}).join('')+'</ul>'
    :'<p class="muted" style="margin:4px 0 8px">Nothing yet. Tap things from your pantry below.</p>';
  var pool=master.filter(function(m){return q?m.n.toLowerCase().indexOf(q)>-1:m.c===sec}).sort(function(a,b){return ((pantry[b.n]>0)-(pantry[a.n]>0))||a.n.localeCompare(b.n)});
  var exact=q&&master.some(function(m){return m.n.toLowerCase()===q});
  return '<p class="muted" style="margin:10px 0 4px;font-weight:700">Ingredients</p>'+list+
    '<div class="pick rpick"><label class="muted" for="rp-q" style="display:block;margin-bottom:4px">Add from your pantry</label><input id="rp-q" type="search" autocomplete="off" placeholder="Search, or pick a section" value="'+h(ui.rpq||'')+'" style="width:100%">'+
    (q?'':'<div class="chips scrollx" style="margin-top:8px" role="group" aria-label="Pantry section">'+cats.map(function(c){return '<button type="button" class="chip'+(c===sec?' on':'')+'" data-act="rpsec" data-c="'+h(c)+'" aria-pressed="'+(c===sec)+'">'+h(c)+'</button>'}).join('')+'</div>')+
    '<div class="chips" style="margin-top:8px">'+pool.map(function(m){var on=ringHas(m.n)>-1,have=pantry[m.n]>0;return '<button type="button" class="chip'+(on?' on':'')+(have?'':' dim')+'" data-act="rppick" data-n="'+h(m.n)+'" aria-pressed="'+on+'">'+(on?'✓ ':'')+h(m.n)+'</button>'}).join('')+
      (q&&!exact?'<button type="button" class="chip" data-act="rpnew">+ Add “'+h(cap(ui.rpq.trim()))+'”</button>':'')+
      (!pool.length&&!q?'<span class="muted">Nothing in '+h(sec)+' yet.</span>':'')+'</div>'+
    (ui.rpaste?'<label class="muted" for="rp-t" style="display:block;margin-top:10px">Paste a list, one per line: name, number</label><textarea id="rp-t" placeholder="Rice, 1&#10;Chicken thighs, 2"></textarea><div class="acts"><button type="button" class="sm primary" data-act="rppaste">Add these</button><button type="button" class="sm" data-act="rppastex">Close</button></div>'
      :'<p style="margin:10px 0 0"><button type="button" class="sm" data-act="rppastex">Paste a list instead</button></p>')+
    '<p class="muted" style="margin:8px 0 0;font-size:13px">Faded ones are out right now. New names get added to your pantry list when you save.</p></div>'}
function ringSave(){return ui.ring.map(function(x){return [ensure(x[0],x[2]||null),Math.max(1,x[1]|0)]})}

Object.assign(A,{
rppick:function(d){var i=ringHas(d.n);if(i>-1){ui.ring.splice(i,1);if(ui.rpsw===i)ui.rpsw=null}else ringAdd(d.n)},
rpnew:function(){var n=(ui.rpq||'').trim();if(!n)return;ringAdd(n,ui.rpsec||rpSec());ui.rpq=''},
rpsec:function(d){ui.rpsec=d.c},
rpqty:function(d){var x=ui.ring[+d.i];if(x)x[1]=Math.max(1,x[1]+(+d.d))},
rpdel:function(d){ui.ring.splice(+d.i,1);ui.rpsw=null},
rppastex:function(){ui.rpaste=!ui.rpaste},
rppaste:function(){var t=$('#rp-t');if(!t)return;var k=0;lines(t.value).forEach(function(x){var m=findM(x[0]),n=m?m.n:cap(x[0]),i=ringHas(n);if(i>-1)ui.ring[i][1]=x[1];else{ui.ring.push([n,x[1],null]);k++}});ui.rpaste=false;toast(k?'Added '+k+(k===1?' ingredient':' ingredients'):'Already on the list')},
/* Open or close the swap box. c 'e' = the form; 'c|id' = a saved recipe's ingredient list. */
rpswap:function(d){if(d.c==='e'){ui.rpsw=ui.rpsw===+d.i?null:+d.i;ui.rcsw=null}else{var k=d.c?d.c+'|'+d.i:null;ui.rcsw=ui.rcsw===k?null:k;ui.rpsw=null}},
rpswapgo:function(d){var i=+d.i;
  if(d.c==='e'){var x=ui.ring[i];if(!x)return;var p=swapPick(x[0],d);if(!p)return;swapInto(ui.ring,i,p.names);ui.rpsw=null;
    if(p.note){if(ui.ringKey==='new')ui.rcNote=(ui.rcNote?ui.rcNote+' ':'')+p.note;else ui.reD=(ui.reD?ui.reD+' ':'')+p.note}toast('Swapped. How much to use is in the note');return}
  var r=recById(d.c.split('|')[1]);if(!r||!r.ing[i])return;var g=r.ing[i][0],p2=swapPick(g,d);if(!p2)return;
  swapInto(r.ing,i,p2.names.map(function(n){return ensure(n)}));if(p2.note)r.note=(r.note?r.note+' ':'')+p2.note;ui.rcsw=null;
  op({t:'upsert',tab:'Recipes',row:{id:r.id,name:r.n,note:r.note,lastCooked:r.last==null?'':iso(r.last),ingredients:r.ing.map(function(x){return x[0]+': '+x[1]}).join('; ')}});toast('Recipe now uses '+p2.names.join(' + '))}
});
/* Keep what's typed in the recipe forms while taps redraw the screen. */
document.addEventListener('input',function(e){var t=e.target;if(!t||!t.id)return;
  if(t.id==='rp-q'){ui.rpq=t.value;render()}else if(t.id==='rc-n')ui.rcName=t.value;else if(t.id==='rc-d')ui.rcNote=t.value;else if(t.id==='re-n')ui.reN=t.value;else if(t.id==='re-d')ui.reD=t.value});
/* Enter in the pantry search adds the one match (or the new name) instead of saving the recipe. */
document.addEventListener('keydown',function(e){var t=e.target;if(e.key!=='Enter'||!t||t.id!=='rp-q')return;e.preventDefault();var q=t.value.trim().toLowerCase();if(!q)return;
  var hits=master.filter(function(m){return m.n.toLowerCase().indexOf(q)>-1}),ex=master.filter(function(m){return m.n.toLowerCase()===q})[0]||(hits.length===1?hits[0]:null);
  if(ex)ringAdd(ex.n);else ringAdd(t.value,ui.rpsec||rpSec());ui.rpq='';t.value='';render()});
