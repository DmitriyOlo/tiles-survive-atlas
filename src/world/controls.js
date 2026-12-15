const query=$('query'),saved=$('saved'),results=$('results'),dialog=$('dialog');
const dot=t=>'<i class="dot" data-t="'+t+'"></i>';
function hideTip(){hover=null;$('tooltip').hidden=true;invalidate()}
function cancel(){cancelAnimationFrame(flight);flight=0}
function go(x,y,z,instant=false){
 cancel();hideTip();z=clamp(z,1,maxZoom());
 const start=performance.now(),from=[cx,cy,zoom];
 function frame(time){
   let p=instant||reduceMotion.matches?1:1-Math.pow(1-clamp((time-start)/310,0,1),3);
   cx=from[0]+(x-from[0])*p;cy=from[1]+(y-from[1])*p;zoom=from[2]+(z-from[2])*p;
   constrain();invalidate();if(p<1)flight=requestAnimationFrame(frame);else flight=0;
 }
 frame(start)
}
function focusState(){
 if(!enabled[selected.t])toggleType(selected.t);
 if(mode===3){pause();sequence(selected.id)}
 if(mobile.matches)fold(false);
 const z=mode===0||mode===4?detailSize()/fit:clamp(48/fit,2.4,10);
 go(selected.x,selected.y,Math.max(zoom,z))
}
function closeMenus(){saved.hidden=true;results.hidden=true;$('faves').setAttribute('aria-expanded','false');query.removeAttribute('aria-activedescendant')}
function toast(msg){$('toast').hidden=false;$('toast').textContent=msg;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,2600)}
function stars(){
 const active=fav.has(selected.id),title=active?'Убрать из избранного':'В избранное';
 $('bookmark').setAttribute('aria-pressed',active);$('bookmark').title=title;$('bookmark').setAttribute('aria-label',title);
 invalidate()
}
function favorite(id){
 if(fav.has(id))fav.delete(id);else fav.add(id);stars();
 try{localStorage.setItem('ts-atlas-favorites',JSON.stringify([...fav]))}catch{toast('Избранное сохранено только до закрытия страницы')}
}
let painted=-1;
function layoutKey(k){return '<i style="background:'+types[k][1]+'"></i>'+types[k][0]}
function updateLayouts(){
 const open=mode===5,k=layoutOnly<0?selected.layout:layoutOnly;
 $('layoutPanel').hidden=!open;$('around').hidden=open;$('legend').hidden=open;
 $('hint').style.visibility=open?'hidden':'';
 $('status').innerHTML=open?layoutKey(selected.layout):dot(selected.t)+statusNames[selected.t];
 for(const [i,btn] of [...$('layoutList').children].entries())btn.setAttribute('aria-pressed',i===layoutOnly);
 $('layoutDesc').textContent=types[k][0]+' · '+types[k][3];
 $('layoutExample').textContent='Пример № '+types[k][2];
 $('layoutReset').disabled=layoutOnly<0;
}
function isolate(k){
 layoutOnly=k===layoutOnly?-1:k;
 if(layoutOnly!==-1&&selected.layout!==layoutOnly)choose(byId.get(types[k][2]),false);
 updateLayouts();resetView()
}
types.forEach((v,k)=>{
 const b=document.createElement('button');b.innerHTML=layoutKey(k)+'<b>'+meta.layouts.totals[k]+'</b>';
 b.title='Выделить на карте · '+v[0];b.onclick=()=>isolate(k);$('layoutList').append(b)
});
$('layoutReset').onclick=()=>isolate(-1);
$('layoutExample').onclick=()=>{
 const k=layoutOnly<0?selected.layout:layoutOnly;
 choose(byId.get(types[k][2]),false);$('photo').click()
};
$('layoutIDs').onclick=()=>{
 const k=layoutOnly<0?selected.layout:layoutOnly;
 const ids=regions.filter(s=>s.layout===k);
 openModal(types[k][0]+' · '+ids.length,'<p>'+types[k][3]+'</p><div id="stateList">'+ids.map(s=>'<button>'+s.id+'</button>').join('')+'</div>');
 for(const b of $('stateList').children)b.onclick=()=>{dialog.close();choose(byId.get(+b.textContent))}
};
function profile(){
 $('name').textContent='Штат '+selected.id;updateLayouts();
 stars();if(painted!==selected.t){landscape(selected.t);painted=selected.t}
 const box=$('neighbors');box.replaceChildren();
 selected.neighbors.forEach((s,i)=>{
   let el=document.createElement(s?'button':'div');
   el.className='neighbor'+(s?'':' outer');el.innerHTML=icon('arrow')+(s?s.id+dot(s.t):'Край');
   el.querySelector('svg').style.transform='rotate('+angles[i]+'deg)';
   el.title=(s?'Штат '+s.id+' · '+statusNames[s.t]+' · ':'')+borderNames[selected.checks[i]];
   el.setAttribute('aria-label',keys[i]+' '+el.title);
   if(s)el.onclick=()=>choose(s);
   box.append(el)
 })
}
function choose(s,center=true,hash=true){
 if(!s)return;
 if(mode===5&&layoutOnly>=0&&layoutOnly!==s.layout)layoutOnly=-1;
 selected=s;closeMenus();query.value='';resetSearch();query.blur();hideTip();
 if(!enabled[s.t])toggleType(s.t);
 if(hash)try{history.replaceState(null,'','#'+s.id)}catch{}
 profile();if(center)focusState();
}
function toggleType(t){
 enabled[t]=!enabled[t];
 let btn=$('types').children[t];btn.setAttribute('aria-pressed',enabled[t]);
 btn.querySelector('svg').outerHTML=icon(enabled[t]?'eye':'hide');
 btn.title=(enabled[t]?'Скрыть':'Показать')+' · '+statusNames[t];
 hideTip()
}
function initTypes(){
 $('sum').textContent=num(regions.length);
 statusNames.forEach((title,t)=>{
  const el=document.createElement('button');el.setAttribute('aria-pressed','true');el.title='Скрыть · '+title;
  el.innerHTML='<canvas aria-hidden="true" width="126" height="130"></canvas><span>'+title+'</span><b>'+num(regions.filter(v=>v.t===t).length)+'</b>'+icon('eye');
  el.querySelector('canvas').getContext('2d').drawImage(tile(t,5,true),0,1,126,112);
  el.onclick=()=>toggleType(t);$('types').append(el)
 })
}
function changeMode(k,quiet=false){
 const was=mode,photo=realView();mode=k;hideTip();pause();view.dataset.mode=k;
 if(k===5)layoutOnly=-1;
 updateLayouts();
 $('sequence').hidden=k!==3;
 if(was===3||k===3)size();
 if(k===3&&was!==k){sequence(regions.length);resetView()}
 $('borderKey').hidden=k!==2;
 if(k===0||k===5)resetView();
 else if(k===4&&!quiet&&!photo&&step()<80)focusState();
 else if(k===1||k===2){if(zoom>maxZoom()||k===1&&step()<12)go(cx,cy,clamp(zoom,k===1?12/fit:1,maxZoom()))}
}
function sequence(n){
 until=clamp(n,1,regions.length);$('range').value=until;$('end').textContent='№ '+until;
 invalidate()
}
function pause(){
 cancelAnimationFrame(playing);playing=0;$('run').innerHTML=icon('play');$('run').setAttribute('aria-label','Воспроизвести');$('run').title='Показать порядок нумерации'
}
function showEndpoint(){
 const s=regions[until-1];
 if(s!==selected)choose(s,false);
}
$('run').onclick=()=>{
 if(playing){pause();showEndpoint();return}
 resetView();if(until===regions.length)sequence(1);
 const start=performance.now(),from=until;
 $('run').innerHTML=icon('pause');$('run').setAttribute('aria-label','Пауза');$('run').title='Пауза';
 function tick(now){
  const radius=Math.sqrt(from)+(now-start)*.0019;
  sequence(Math.floor(radius*radius));
  if(until<regions.length)playing=requestAnimationFrame(tick);else {pause();showEndpoint()}
 }
 playing=requestAnimationFrame(tick)
};
$('range').max=regions.length;$('range').oninput=()=>{pause();sequence(+$('range').value)};
$('range').onchange=showEndpoint;
function zoomAt(x,y,mult,quick){
 const z=clamp(zoom*mult,1,maxZoom()),[u,v]=local(x,y);
 go(u-(x-w/2)/(fit*z),v-(y-h/2)/(fit*z*ratio),z,quick)
}
const resetView=()=>go(...worldCenter,1);
$('plus').onclick=()=>zoomAt(w/2,h/2,1.42);$('minus').onclick=()=>zoomAt(w/2,h/2,1/1.42);$('fit').onclick=resetView;
$('locate').onclick=()=>{if(realView()&&step()>=detailSize()-.1){openNative();return}changeMode(0,true);focusState()};
$('bookmark').onclick=()=>favorite(selected.id);
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>changeMode(+btn.dataset.mode));
const pointers=new Map();
let gesture,dragged=false;
function xy(e,el=map){const b=el.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
function distance(){
 const [a,b]=pointers.values();return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))]
}
map.addEventListener('wheel',e=>{
 e.preventDefault();zoomAt(...xy(e),Math.exp(-clamp(e.deltaY*(e.deltaMode===1?22:1),-240,240)*.00225),true)
},{passive:false});
map.onpointerdown=e=>{
 if(e.button!==0)return;
 hideTip();closeMenus();query.blur();cancel();map.setPointerCapture(e.pointerId);
 let p=xy(e);pointers.set(e.pointerId,p);
 if(pointers.size===1){dragged=false;gesture={p,cx,cy}}
 else if(pointers.size===2){dragged=true;let [x,y,d]=distance();gesture={d,zoom,at:local(x,y)}}
};
map.onpointermove=e=>{
 const [x,y]=xy(e);
 if(pointers.has(e.pointerId)){
  pointers.set(e.pointerId,[x,y]);
  if(pointers.size===2){
   const [u,v,d]=distance();zoom=clamp(gesture.zoom*d/gesture.d,1,maxZoom());cx=gesture.at[0]-(u-w/2)/step();cy=gesture.at[1]-(v-h/2)/step()/ratio;
  }else if(pointers.size===1){
   const dx=x-gesture.p[0],dy=y-gesture.p[1];
   if(Math.hypot(dx,dy)>4)dragged=true;
   if(!dragged)return;
   cx=gesture.cx-dx/step();cy=gesture.cy-dy/step()/ratio;
  }
  map.style.cursor='grabbing';constrain();invalidate();return
 }
 if(e.pointerType==='touch'||flight)return;
 if(realView()&&(step()>210||!showOverlay)){if(hover)hideTip();map.style.cursor='grab';return}
 const s=hit(x,y),tip=$('tooltip');
 map.style.cursor=s?'pointer':'grab';
 if(!s){if(hover)hideTip();return}
 if(s!==hover){
  hover=s;invalidate();tip.hidden=false;
  tip.innerHTML='<strong>Штат '+s.id+'</strong><span>'+layoutKey(s.layout)+'</span><span>'+dot(s.t)+statusNames[s.t]+'</span>'
 }
 tip.style.left=(x+tip.offsetWidth+23>w?x-15-tip.offsetWidth:x+16)+'px';
 tip.style.top=clamp(y-tip.offsetHeight-12,7,h-tip.offsetHeight-7)+'px'
};
map.onpointerleave=hideTip;
map.onpointerup=map.onpointercancel=e=>{
 if(!pointers.delete(e.pointerId))return;
 if(pointers.size===1)gesture={p:[...pointers.values()][0],cx,cy};
 if(pointers.size===2){let [x,y,d]=distance();gesture={d,zoom,at:local(x,y)}}
 if(!pointers.size){
  if(!dragged&&e.type==='pointerup'){
   let s=hit(...xy(e));if(s)choose(s,!(realView()&&step()>680));else if(mobile.matches)fold(false)
  }
  map.style.cursor='grab'
 }
};
map.ondblclick=e=>{
 if(!realView())return;
 let [x,y]=xy(e),s=hit(x,y);
 if(!s)return;
 if(selected!==s)choose(s,false);
 if(step()<rasterW/dpr*.73)openNative();else zoomAt(x,y,1.52)
};
mini.onpointerdown=e=>{
 mini.setPointerCapture(e.pointerId);moveMini(e)
};
function moveMini(e){
 const [x,y]=xy(e,mini);go((x/mini.clientWidth-.5)*304/4.1-28,(y/mini.clientHeight-.5)*214/2.82+5.5,zoom,true)
}
mini.onpointermove=e=>{if(mini.hasPointerCapture(e.pointerId))moveMini(e)};
let options=[],cursor=0;
function result(s,starred=false){
 const el=document.createElement('div');el.className='result';
 el.innerHTML='<button type="button">'+dot(s.t)+'Штат '+s.id+'<small>'+types[s.layout][0]+'</small></button>';
 el.firstChild.onclick=()=>choose(s);
 if(starred){
   const b=document.createElement('button');b.type='button';b.className='plain';b.innerHTML=icon('star');b.title='Убрать из избранного';b.setAttribute('aria-label',b.title);b.onclick=()=>{favorite(s.id);drawSaved()};el.append(b)
 }else{el.setAttribute('role','option');el.id='opt'+s.id}
 return el
}
function drawSaved(){
 saved.innerHTML='<h3>Избранное<small>'+fav.size+'</small></h3>';
 if(!fav.size)saved.innerHTML+='<p>Выбери штат и нажми звезду в его карточке. Здесь появится быстрый переход к нему.</p>';
 for(let n of [...fav].reverse())saved.append(result(byId.get(n),true));
}
$('faves').onclick=()=>{let open=saved.hidden;closeMenus();if(open){drawSaved();saved.hidden=false;$('faves').setAttribute('aria-expanded','true')}};
function resetSearch(){
 $('clear').hidden=!query.value;$('search').querySelector('kbd').hidden=!!query.value;
}
function activeOption(){
 if(!options.length)return;
 [...results.children].forEach((el,i)=>{el.classList.toggle('active',i===cursor);el.setAttribute('aria-selected',i===cursor)});
 const el=results.children[cursor];query.setAttribute('aria-activedescendant',el.id);el.scrollIntoView({block:'nearest'});
}
function search(){
 resetSearch();closeMenus();cursor=0;options=[];
 const q=query.value.trim().replace(/^(штат\s*)?[#№]?\s*/i,'').replace(/\s/g,'').replace(/^0+(?=\d)/,'');
 if(!query.value)return;
 results.hidden=false;
 results.replaceChildren();
 if(/^\d+$/.test(q))options=regions.filter(s=>String(s.id).startsWith(q)).slice(0,7);
 if(!options.length){results.innerHTML='<p>Нет такого штата. Укажи номер от 1 до '+regions.at(-1).id+'.</p>';return}
 options.forEach(s=>results.append(result(s)));activeOption()
}
query.oninput=search;query.onfocus=search;
$('clear').onclick=()=>{query.value='';query.focus();search()};
$('search').onsubmit=e=>{e.preventDefault();if(!results.hidden&&options.length)choose(options[cursor]);else search()};
query.onkeydown=e=>{
 if(e.key==='Escape'){query.value='';search();query.blur();e.stopPropagation()}
 else if(['ArrowDown','ArrowUp'].includes(e.key)&&options.length){
   e.preventDefault();cursor=(cursor+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;activeOption()
 }
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#search,#saved,#faves'))closeMenus()});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||dialog.open||e.target===query||e.target===$('range'))return;
 if(e.key==='/'||e.code==='Slash'){e.preventDefault();query.focus();query.select();return}
 if(e.key==='Escape'){closeMenus();fold(false);hideTip();return}
 if(e.key==='Home'){e.preventDefault();resetView()}
 else if(e.key==='+'||e.key==='=')$('plus').click();
 else if(e.key==='-'||e.key==='−')$('minus').click();
 else if(e.key.startsWith('Arrow')){
   e.preventDefault();const k=e.key.slice(5);
   go(cx+({Right:1,Left:-1}[k]||0)*125/step(),cy+({Down:1,Up:-1}[k]||0)*125/step()/ratio,zoom)
 }
});
function fold(open){document.querySelector('aside').classList.toggle('open',open);$('expand').setAttribute('aria-expanded',open)}
$('cover').onclick=e=>{if(mobile.matches&&!e.target.closest('#bookmark'))fold(!document.querySelector('aside').classList.contains('open'))};
$('fs').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('В этом браузере используй клавишу F11')}};
document.onfullscreenchange=()=>{const f=!!document.fullscreenElement,b=$('fs');b.innerHTML=icon(f?'reduce':'full');b.title=f?'Выйти из полноэкранного режима':'На весь экран';b.setAttribute('aria-label',b.title)};
function openModal(name,html,shot=false){
 closeMenus();hideTip();dialog.classList.toggle('shot',shot);$('modalName').textContent=name;$('content').innerHTML=html;dialog.showModal()
}
$('close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}};
$('photo').onclick=()=>{
 const src=selected.proof||selected.pic;
 openModal('Штат '+selected.id+' · снимок из игры','<p id="missing" hidden>Снимок недоступен. Проверь, что папки со снимками находятся рядом с атласом.</p>',true);
 const img=new Image();img.alt='Снимок из игры, штат '+selected.id;img.onerror=()=>{img.hidden=true;$('missing')?.removeAttribute('hidden')};
 $('content').append(img);img.src=src;
};
$('help').onclick=()=>openModal('Об атласе','<p>Введи номер штата и нажми Enter. В «Обзоре» при приближении схема автоматически сменяется снимками из игры.</p><ul><li>Колесо или жест двумя пальцами меняют масштаб. Перетаскивай карту, чтобы перейти границу. Клавиша Home показывает весь мир.</li><li>Кнопка «1:1» открывает центр выбранного штата в масштабе исходных кадров. Значок глаза убирает линии, номера и мини-карту.</li><li>Штриховка показывает места, где нет пригодного кадра. Серые земли на снимках могут быть руинами. Статус определён по надписи в игре.</li><li>«Исходник» открывает отдельный кадр. Стрелки в карточке ведут к соседям. На телефоне нажми на карточку, чтобы раскрыть её.</li></ul><p>Пейзажи в карточках и значки на обзорной схеме условные. На слое «Снимки» использованы реальные кадры с поправкой на перспективу. На стыках иногда меняются яркость и подписи.</p>');
const date=new Date(meta.last.slice(0,10)+'T12:00:00').toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'});$('date').textContent=date;
$('data').onclick=()=>{
 const a=meta.count;
 openModal('Данные карты','<p>Снимки собраны 14–15 декабря 2026 г. Последний кадр — '+meta.last.slice(11,16)+' по Москве. Атлас работает локально. Новые штаты автоматически не добавляются.</p><p><b>'+num(records.length)+' штатов</b> с уникальными номерами и координатами. Границы показаны в масштабе ромбов на карте мира.</p><p>Из '+num(a.observed_shared+a.position_only)+' общих границ напрямую пройдено '+num(a.observed_shared)+'. Ещё '+num(a.position_only)+' определены по расположению соседей.</p><p>На '+a.no_crossing_observed+' сторонах внешнего контура камера остановилась у края. Ещё '+a.unexplored+' сторон не проверены. Этот контур охватывает все найденные штаты.</p><p>Из 9 853 кадров собрана мозаика, покрывающая <b>'+percentage(0)+'</b> площади всех штатов. Для № '+selected.id+' отснято '+percentage(selected.id)+'. В процент входят видимые участки руин. Пробелы между проходами оставлены пустыми.</p><a download href="Покрытие.csv" class="link">'+icon('download')+'Покрытие по штатам</a><a download href="Штаты.csv" class="link">'+icon('download')+'Таблица CSV</a><a download href="world.json" class="link">'+icon('download')+'Карта JSON</a>')
};
for(let i=0;i<8;i++){
 const y=i%2?-26:-41,fill=i%2?'#9c916f':'#e0c591';
 $('petals').innerHTML+='<g transform="rotate('+(i*45)+')"><path d="M0 0 L-5 -6 L0 '+y+'Z" fill="'+fill+'"/><path d="M0 0 L5 -6 L0 '+y+'Z" stroke="'+fill+'" stroke-width=".7" fill="#294151"/></g>'
}
window.addEventListener('hashchange',()=>choose(byId.get(+location.hash.slice(1)),true,false));
const startByType=false;
initTypes();profile();size();sequence(regions.length);
if(startByType||location.hash==='#types')changeMode(5);
if(first)go(first.x,first.y,(mode===5?55:detailSize())/fit,true);
