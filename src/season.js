/* ---------- seasonal TV: colors follow the time of day, decorations follow the calendar ----------
   Preview any day on the TV page with ?date=2027-02-14 and/or ?tod=morning|afternoon|evening|night. */
var SQ=(function(){try{return new URLSearchParams(location.search)}catch(e){return {get:function(){return null}}}})();
function sDate(){var q=SQ.get('date'),m=q&&/^(\d{4})-(\d\d)-(\d\d)$/.exec(q);var d=m?new Date(+m[1],m[2]-1,+m[3]):new Date();d.setHours(0,0,0,0);return d}
function sTod(){var q=SQ.get('tod');if(/^(morning|afternoon|evening|night)$/.test(q||''))return q;
  if(ui.tv==='daylight')return 'afternoon';if(ui.tv==='midnight')return 'night';
  var h=new Date().getHours();return h>=5&&h<11?'morning':h>=11&&h<17?'afternoon':h>=17&&h<21?'evening':'night'}
function easter(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),hh=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-hh-k)%7,m=Math.floor((a+11*hh+22*l)/451),mo=Math.floor((hh+l-7*m+114)/31),da=((hh+l-7*m+114)%31)+1;return new Date(y,mo-1,da)}
function nthDow(d,n,dow){return d.getDay()===dow&&Math.ceil(d.getDate()/7)===n}

/* What the day looks like: palette, decorations, a holiday greeting, a small note, an ornament. */
function seasonOf(d){
  var m=d.getMonth(),dd=d.getDate(),s={pal:'base',deco:[],greet:'',note:'',orn:''};
  var ed=Math.round((d-easter(d.getFullYear()))/DAY);
  if(m===11){s.pal='dec';s.deco=['lights'];
    if(dd>=24&&dd<=30)s.deco.push('snow');
    if(dd===24){s.greet='Merry Christmas Eve';s.orn='tree'}
    if(dd===25){s.greet='Merry Christmas';s.orn='tree'}
    if(dd===31){s.greet='Happy New Year’s Eve';s.deco=['lights','confetti'];s.orn='star'}}
  else if(m===0){s.pal='jan';s.deco=['snow'];
    if(dd===1){s.greet='Happy New Year';s.deco=['confetti'];s.orn='star'}
    if(nthDow(d,3,1))s.note='Martin Luther King Jr. Day'}
  else if(m===1){s.pal='feb';s.deco=['hearts'];
    if(dd===2)s.note='Groundhog Day';
    if(nthDow(d,3,1))s.note='Presidents’ Day';
    if(dd===14){s.pal='val';s.greet='Happy Valentine’s Day';s.deco=['hearts','hearts2'];s.orn='heart'}}
  else if(m===2){s.pal='mar';s.deco=[dd<20?'drizzle':'petals'];
    if(nthDow(d,2,0))s.note='Clocks sprang forward today';
    if(dd===17){s.pal='pat';s.greet='Happy St. Patrick’s Day';s.deco=['clovers'];s.orn='clover'}
    if(dd===20)s.note='First day of spring'}
  else if(m===3){s.pal='apr';s.deco=['petals'];
    if(dd===1)s.note='April Fools’ Day';
    if(dd===22)s.note='Earth Day'}
  if(ed===-2)s.note='Good Friday';
  if(ed===-1||ed===0){s.pal='easter';s.deco=['petals'];s.orn='eggs';if(ed===0)s.greet='Happy Easter'}
  /* the day's own weather */
  var w=wx&&wx[0]&&!SQ.get('date')?wx[0].c:'';
  if(w==='rain'&&s.deco.indexOf('drizzle')<0)s.deco.push('drizzle');
  if(w==='snow'&&s.deco.indexOf('snow')<0)s.deco.push('snow');
  /* birthdays and anniversaries on the calendar */
  var t=d.getTime();events.forEach(function(e){if(/birthday|anniversary/i.test(e.n)&&nextOcc(e)===t){s.deco.push(/anniv/i.test(e.n)?'hearts':'balloons');s.note=e.n}});
  return s}

/* Backgrounds: [light top, light bottom, evening top, evening bottom, night top, night bottom]. Blue stays the heart. */
var PAL={base:['#D6E5FF','#9DBDF5','#4467BE','#22336F','#1C2A5A','#0D1533'],
 dec:['#DCE8FF','#A3C0F5','#3F62BC','#1B2A64','#1A2759','#0B1230'],
 jan:['#F0F5FF','#BCD1F5','#4A6CB8','#23366E','#1E2C5C','#0E1534'],
 feb:['#FFE4EE','#B7CBF7','#5866B8','#272F6E','#2A2A5E','#11122F'],
 val:['#FFD2E1','#C5C8F4','#7262B6','#2E2A6C','#3A2860','#160F30'],
 mar:['#E4F4F0','#A9C6F2','#3F6AB4','#1E3568','#1B2C58','#0C1630'],
 pat:['#D8F1E0','#A6C7EE','#2F6AA6','#163A60','#183257','#0A1A2E'],
 apr:['#FFEFF3','#A9CBF5','#4C6FC0','#233A72','#1E2C5C','#0E1534'],
 easter:['#FFF1DC','#C9D7FA','#6070C0','#2A3474','#262D60','#101433']};
var ORN={tree:'<svg viewBox="0 0 24 24"><path d="M12 2l6 8h-3l5 7H4l5-7H6z" fill="#3F8F6B"/><rect x="10.5" y="17" width="3" height="4" fill="#8A6040"/><circle cx="12" cy="3" r="1.6" fill="#F2C94C"/></svg>',
 star:'<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill="#F2C94C"/></svg>',
 heart:'<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3.2 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.7 0 6 3.7 4.5 7.2C19.5 16.4 12 21 12 21z" fill="#F07FA6"/></svg>',
 clover:'<svg viewBox="0 0 24 24"><g fill="#3FA66B"><circle cx="12" cy="7" r="4.2"/><circle cx="7.3" cy="13" r="4.2"/><circle cx="16.7" cy="13" r="4.2"/></g><path d="M12 13c.5 4 1.5 6.5 3.5 8.5" stroke="#2F7D50" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
 eggs:'<svg viewBox="0 0 54 24"><ellipse cx="9" cy="13" rx="7" ry="9" fill="#BFD4FF"/><ellipse cx="27" cy="13" rx="7" ry="9" fill="#FFC9DA"/><ellipse cx="45" cy="13" rx="7" ry="9" fill="#FFE9A8"/><path d="M2.5 12h13M20.5 14h13M38.5 11h13" stroke="#fff" stroke-width="2"/></svg>'};
var HEART='<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3.2 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.7 0 6 3.7 4.5 7.2C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>';
var CLOVER='<svg viewBox="0 0 24 24"><g fill="currentColor"><circle cx="12" cy="7" r="4.2"/><circle cx="7.3" cy="13" r="4.2"/><circle cx="16.7" cy="13" r="4.2"/></g></svg>';

/* Particles keep their place across re-renders: each one's delay comes from the clock. */
function parts(cls,n,o){var out='',sec=Date.now()/1000;for(var k=0;k<n;k++){var dur=o.dur[0]+(k*7%10)/10*(o.dur[1]-o.dur[0]),sz=o.sz[0]+(k*3%5)/4*(o.sz[1]-o.sz[0]),off=(k*1.7+(o.sh||0))%dur,c=o.col?o.col[k%o.col.length]:'';
  out+='<span class="'+cls+'" style="left:'+((k*37+11+(o.sh||0))%100)+'%;width:'+sz.toFixed(2)+'cqw;height:'+(sz*(o.h||1)).toFixed(2)+'cqw;animation-duration:'+dur.toFixed(1)+'s;animation-delay:-'+((sec+off)%dur).toFixed(1)+'s'+(c?';color:'+c+';background-color:'+(o.fill?c:'transparent'):'')+'">'+(o.svg||'')+'</span>'}return out}
function lightsHTML(){var sw=5,per=7,pal=[['#FFF4D6','rgba(255,236,190,.55)'],['#7FB2FF','rgba(110,165,255,.6)']],path='',out='';
  for(var i=0;i<sw;i++){var x0=i*100/sw,x1=(i+1)*100/sw;path+=(i?'':'M0 6 ')+'Q'+((x0+x1)/2)+' 70 '+x1+' 6 '}
  out+='<svg class="wire" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="'+path+'" fill="none" stroke="#3B4766" stroke-width="1.4" vector-effect="non-scaling-stroke" opacity=".7"/></svg>';
  for(var s=0;s<sw;s++)for(var j=1;j<per;j++){var t=j/per,x=(s+t)*100/sw,y=0.1+2.133*t*(1-t),c=pal[(s*per+j)%2];
    out+='<span class="bulb" style="left:'+x.toFixed(2)+'%;top:calc('+(y*5).toFixed(2)+'cqw + .25cqw);--c:'+c[0]+';--g:'+c[1]+';animation-delay:-'+((s*per+j)*0.73%3.2).toFixed(2)+'s"></span>'}
  return out}
var DECO={
 lights:lightsHTML,
 snow:function(){return parts('p fall snow',34,{dur:[14,24],sz:[.25,.7],fill:1,col:['#fff']})},
 confetti:function(){return parts('p fall conf',36,{dur:[9,16],sz:[.45,.7],h:1.6,fill:1,col:['#FFFFFF','#F2C94C','#9FC1FF','#C9D8FF','#E8D9A8']})},
 hearts:function(){return parts('p rise svg',16,{dur:[16,26],sz:[1,2],col:['#F07FA6','#F59AB8','#6F9BF0','#FFFFFF'],svg:HEART})},
 hearts2:function(){return parts('p rise svg',12,{dur:[18,28],sz:[1.2,2.2],col:['#F07FA6','#FFFFFF','#FFC2D6'],svg:HEART,sh:19})},
 clovers:function(){return parts('p fall spin svg',18,{dur:[14,22],sz:[1,1.8],col:['#3FA66B','#7ACC8E','#2F8F5A'],svg:CLOVER})},
 petals:function(){return parts('p fall spin petal',24,{dur:[13,21],sz:[.6,1],h:.65,fill:1,col:['#F4A7C0','#FFFFFF','#F8C1D3']})},
 drizzle:function(){return parts('p fall rain',28,{dur:[1.6,2.6],sz:[.12,.14],h:12})},
 balloons:function(){return parts('p rise balloon',8,{dur:[20,30],sz:[1.8,2.4],h:1.2,fill:1,col:['#7FA9F5','#FFFFFF','#F59AB8','#BFD4FF']})}};
function seasonBoard(){
  var d=sDate(),s=seasonOf(d),tod=sTod(),p=PAL[s.pal]||PAL.base,dark=tod==='evening'||tod==='night',seen={},deco='';
  var bg=tod==='morning'?'linear-gradient(160deg,#FFF3E0 0%,'+p[0]+' 38%,'+p[1]+' 100%)':tod==='afternoon'?'linear-gradient(160deg,'+p[0]+','+p[1]+')':tod==='evening'?'linear-gradient(160deg,'+p[2]+','+p[3]+')':'linear-gradient(160deg,'+p[4]+','+p[5]+')';
  s.deco.forEach(function(k){if(DECO[k])deco+=(seen[k]?'':DECO[k]());seen[k]=1});
  return {s:s,tod:tod,dark:dark,lit:s.deco.indexOf('lights')>-1,bg:bg,deco:deco?'<div class="deco" aria-hidden="true">'+deco+'</div>':'',orn:ORN[s.orn]?'<span class="orn" aria-hidden="true">'+ORN[s.orn]+'</span>':''}}
