'use strict';
const $=id=>document.getElementById(id),db=JSON.parse($('data').textContent);
const {tables,kind,svg,counts,label,neighbours}=exportsForAtlas(db,JSON.parse($('grid').textContent));
const fmt=n=>n.toLocaleString('ru-RU'),states=db.states,byId=new Map(states.map(s=>[s.id,s]));
const live=states.filter(t=>t.s===1),ruins=states.filter(t=>t.s===2);
const total=live.reduce((n,t)=>n+t.objects.length,0);
const checks=live.flatMap(t=>t.objects.filter(o=>o.proof!=null).map(o=>({t,o}))).sort((a,b)=>Number(b.o.review)-Number(a.o.review));
const pending=checks.filter(q=>q.o.review).length;
const models=db.models,forModel=i=>live.filter(t=>t.model===i);
const canvas=$('cv'),ctx=canvas.getContext('2d'),card=$('details'),cache=new Map();
let width=1,height=1,dpr=1,cx=0,cy=0,scale=1,minimum=1,queued=false,drag;
let tab='world',state=live.at(-1)||states.at(-1),model=state.model>=0?state.model:0,object=null,focus=false,tag='',limit=120;
let results=[],visiblePins=[];
const heading={world:'Карта мира',allies:'Союзы и владения',models:'Макеты территорий',review:'Сверка подписей'};
const source=id=>'data:image/jpeg;base64,'+$(id).textContent;
const modelSource=i=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg(i));
const mapColor=['#51dbb0','#78bdf5','#ffbd70','#bd90fa','#5bdeef'];
const activeColor=t=>t.s===2?'#576d80':t.s===0?'#344558':mapColor[models[t.model]?.group]||'#e3d884';
const slug=o=>'['+o.tag+'] '+kind(o)+(o.rank?' · ур. '+o.rank:'');
const btn=(a,t)=>`<button data-act="${a}">${t}</button>`;
const dbdate=db.date.split('-').reverse().join('.');
$('date').textContent=dbdate+'  ·  '+(db.finished?'полный обход':'частичный обход');
document.title='Tiles Survive · '+dbdate;
function queue(){if(!queued){queued=true;requestAnimationFrame(draw)}}
function photo(id){
 if(!cache.has(id)){
  const img=new Image();
  img.onload=queue;
  img.src=id.startsWith('svg-')?modelSource(+id.slice(4)):source(id);
  cache.set(id,img);
  if(!id.startsWith('mini-')){
   const heavy=[...cache.keys()].filter(k=>!k.startsWith('mini-'));
   if(heavy.length>6)cache.delete(heavy[0]);
  }
 }
 const im=cache.get(id);return im.complete&&im.naturalWidth?im:null;
}
function centerY(){return Math.max(50,(height-(card.offsetHeight?card.offsetHeight+12:0))*.5)}
function fit(){
  const h=Math.max(80,2*centerY()-(tab==='models'?90:36));
 if(tab==='world'){
  const xs=states.map(t=>t.x),ys=states.map(t=>t.y);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  minimum=Math.min((width-18)/(x1-x0+2.6),h/((y1-y0+2.6)*.7073));
  if(focus){
   cx=state.x;cy=state.y*.7073;
   scale=Math.max(minimum,Math.min(width*.46,h*.665));
  }else{cx=(x0+x1)/2;cy=(y0+y1)*.7073/2;scale=minimum}
 }else{
  minimum=Math.max(.01,Math.min((width-22)/2,h/1.43));
  scale=minimum;cx=cy=0;
  if(object&&tab==='review')zoomObject();
 }
 queue();
}
function zoomObject(){
 if(!object)return;
 scale=minimum*6;cx=object.x/5000-1;cy=(object.y/5000-1)*.7073;queue();
}
function zoom(factor,x=width/2,y=centerY()){
 const next=Math.max(minimum*.82,Math.min(5200,scale*factor));
 cx+=(x-width/2)*(1/scale-1/next);cy+=(y-centerY())*(1/scale-1/next);
 scale=next;queue();
}
function diamond(x,y,w,h){
 ctx.beginPath();ctx.moveTo(x-w,y);ctx.lineTo(x,y-h);ctx.lineTo(x+w,y);ctx.lineTo(x,y+h);ctx.closePath();
}
const marker=(s,x,y,n,color='#fff')=>{
 ctx.font='600 '+n+'px Segoe UI, sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineWidth=3.5;ctx.lineJoin='round';
 ctx.strokeStyle='#071926';ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y);
};
function draw(){
 queued=false;visiblePins=[];
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0a1520';ctx.fillRect(0,0,width,height);
 const ox=width/2-cx*scale,oy=centerY()-cy*scale,h=scale*.7073;
 if(tab==='world'){
  for(const t of states){
   const x=ox+t.x*scale,y=oy+t.y*h;
   if(x<-scale||x>width+scale||y<-h||y>height+h)continue;
   const hit=focus&&t===state;
   diamond(x,y,scale,h);ctx.fillStyle=t.s===2?'#243747':t.s===1?'#20444d':'#111f2a';ctx.fill();
   if(t.s===1){
    const high=scale*dpr>170&&((Math.abs(x-width/2)<=scale*1.25&&Math.abs(y-centerY())<=h*1.5)||hit);
    const img=(high&&photo('map-'+t.id))||photo('mini-'+t.id);
    if(img){ctx.save();ctx.clip();ctx.drawImage(img,x-scale,y-h,2*scale,2*h);ctx.restore()}
   }
   ctx.lineWidth=scale<18?.8:1.55;ctx.strokeStyle=activeColor(t);ctx.stroke();
   if(scale>=23&&(!hit||scale<125))marker(t.id,x,y,Math.min(18,Math.max(9,scale*.33)),t.s===1?'#fff':'#a2b3c1');
  }
  if(focus){diamond(ox+state.x*scale,oy+state.y*h,scale,h);ctx.lineWidth=3;ctx.strokeStyle='#ffdb86';ctx.stroke()}
  return;
 }
 if(tab==='models'){
  const pic=photo('svg-'+model);
  if(pic)ctx.drawImage(pic,ox-scale,oy-scale*1880/2640,scale*2,scale*3760/2640);
  return;
 }
 if(state.s!==1)return;
 const image=photo('map-'+state.id)||photo('mini-'+state.id);
 if(image)ctx.drawImage(image,ox-scale,oy-h,scale*2,h*2);
 const objects=state.objects.filter(o=>!tag||o.tag===tag||o===object);
 if(object)objects.sort((a,b)=>Number(a===object)-Number(b===object));
 for(const o of objects){
  const x=ox+(o.x/5000-1)*scale,y=oy+(o.y/5000-1)*h;
  if(x<-60||x>width+60||y<-60||y>height+60)continue;
  const hit=o===object;visiblePins.push({x,y,o});
  ctx.beginPath();ctx.arc(x,y,hit?8:scale>650?5:3.4,0,Math.PI*2);
  ctx.fillStyle=hit?'#fff':o.review?'#ffbf6a':'#50e7c2';ctx.fill();ctx.lineWidth=hit?4:1.4;ctx.strokeStyle=hit?'#de6a35':'#123345';ctx.stroke();
  if(hit||scale>1100||tag)marker('['+o.tag+']',x,y-17,hit?17:13);
 }
}
function resize(){
 dpr=Math.min(2,window.devicePixelRatio||1);width=canvas.clientWidth;height=canvas.clientHeight;
 canvas.width=width*dpr;canvas.height=height*dpr;fit();
}
function evidence(o){
 const c=$('clip');if(!c)return;
 const im=new Image();
 im.onload=()=>{
  const i=o.proof%64;c.getContext('2d').drawImage(im,(i%4)*512,Math.floor(i/4)*88,512,88,0,0,512,88);
  c.onclick=()=>openImage(c.toDataURL(),'Подпись · № '+state.id,'label.png');
 };
 im.src=source('proof-'+Math.floor(o.proof/64));
}
function detail(){
 const t=state;
 if(tab==='world'){
  if(!focus){card.innerHTML='';return}
  const adj=neighbours(t).map((id,i)=>id?btn('go'+id,['↖','↗','↙','↘'][i]+' '+id):'').join('');
  card.innerHTML=`<div class="row"><h3>№ ${t.id} · ${label(t)}</h3>${btn('close','Закрыть')}</div>
  <p>${t.s===1?t.at+' · '+t.objects.length+' объектов · '+t.count+' кадров':t.s===2?'Руины · панорама пропущена':'Позиция в плане · съёмка не закончена'}</p>
  <div class="actions">${t.s===1?btn('allies','Союзы')+btn('photo','Панорама')+(t.model>=0?btn('models','Макет'):''):''}${adj}</div>`;
 }else if(tab==='models'){
  const m=models[model],members=forModel(model);
  card.innerHTML=`<div class="row"><h3>${m.name}</h3><span>${m.pins.length} меток</span></div>
  <p>${m.observed?'Группа похожих карт · предварительное расположение подписей':'Типовая схема · границы приблизительные'} · Штатов ${members.length}</p>
  <div class="actions">${btn('svg','Скачать SVG')+btn('png','PNG')}${members.length?'<select id="member" aria-label="Перейти к штату"><option value="">Открыть штат…</option>'+members.map(t=>'<option>'+t.id+'</option>').join('')+'</select>':''}</div>`;
  if($('member'))$('member').onchange=e=>{if(e.target.value)go('world',byId.get(+e.target.value))};
 }else{
  if(!live.length||tab==='review'&&!object){card.innerHTML='<h3>Нет записей для просмотра</h3>';return}
  const o=object;
  card.innerHTML=`<div class="row"><h3>№ ${t.id} · ${o?slug(o):tag?'['+tag+']':label(t)}</h3><span class="pill">${t.at}</span></div>
  <p>${o?'Кадр '+o.shot+' · '+o.time+' · наблюдений '+o.n+(o.old&&o.old!==o.tag?' · было ['+o.old+']':'')+(o.reason?' · '+o.reason:''):t.objects.length+' объектов · '+counts(t).length+' тегов'}</p>
  ${o?.proof!=null?'<canvas width="512" height="88" id="clip"></canvas>':''}
  <div class="actions">${btn('world','На карте')}${btn('photo','Панорама')}${tab==='review'?btn('allies','Союзы'):''}${tag||o?btn('reset','Все метки'):''}${o?btn('focus','Приблизить'):''}</div>`;
  if(o?.proof!=null)evidence(o);
 }
 queue();
}
function go(mode,t,selected=null,filterTag=''){
 tab=mode;state=t||live.at(-1)||states.at(-1);focus=!!t;object=selected;tag=filterTag;
 if(state.model>=0)model=state.model;
 if((tab==='allies'||tab==='review')&&state.s!==1&&live.length)state=live[0];
 if(tab==='review'&&!object){
  const entry=checks.find(q=>q.t===state)||checks[0];
  if(entry){state=entry.t;object=entry.o}
 }
 for(const b of $('tabs').children)b.classList.toggle('on',b.dataset.tab===tab);
 const lines={world:`Всего ${fmt(states.length)} · снято ${live.length} · руины ${ruins.length}${states.length-live.length-ruins.length?' · в работе '+(states.length-live.length-ruins.length):''}`,
 allies:fmt(total)+' объектов с тегами · '+live.filter(t=>t.objects.length).length+' штатов',
 models:models.length+' схем · '+live.filter(t=>t.model<0).length+' без макета',
 review:`Проверить ${fmt(pending)} · уточнено программой ${checks.length-pending}`};
 $('summary').innerHTML='<h2>'+heading[tab]+'</h2><p>'+lines[tab]+'</p>';
 const opts={world:['Все штаты','С панорамами','Руины','Не завершены','Без макета'],allies:['Все союзы','Владеют Аркадией','Есть вопросы'],models:['Все макеты','В этой съёмке'],review:['Все записи','Требуют проверки','Уточнены автоматически']};
 $('filter').innerHTML=opts[tab].map((s,i)=>`<option value="${i}">${s}</option>`).join('');
 $('q').value='';$('q').placeholder=tab==='models'?'Номер штата или тип карты':'Номер штата или тег союза';
 $('hint').hidden=tab==='models';
 $('hint').textContent={world:'Колесо меняет масштаб · нажмите на штат',models:'',allies:'Выберите союз или метку на панораме',review:'Жёлтым отмечены спорные теги'}[tab];
 refresh();detail();fit();route();
}
function route(){history.replaceState(null,'','#'+tab+'/'+state.id)}
function refresh(){
 const q=$('q').value.trim().replace(/[\[\]№#]/g,'').toLowerCase(),f=+$('filter').value;
 const number=/^\d+$/.test(q),match=t=>String(t.id).startsWith(q);
 const has=(t,o)=>!q||match(t)||o.tag.toLowerCase().includes(q);
 results=[];
 if(tab==='world'){
  for(const t of states)if([true,t.s===1,t.s===2,t.s===0,t.s===1&&t.model<0][f]&&(!q||match(t)||t.objects.some(o=>has(t,o))))
   results.push({t,title:'№ '+t.id,right:t.s===1?t.objects.length+' об.':t.status,line:label(t)});
 }else if(tab==='allies'){
  for(const t of live)for(const g of counts(t))if(has(t,g)&&(!f||f===1&&g.arc||f===2&&g.review))
   results.push({t,tag:g.tag,title:'['+g.tag+'] · № '+t.id,right:g.count+' об.',line:(g.arc?'Аркадия · ':'')+label(t)});
  results.sort((a,b)=>parseInt(b.right)-parseInt(a.right));
 }else if(tab==='models'){
  models.forEach((m,i)=>{
   const a=forModel(i);
   if((!f||a.length)&&(!q||m.name.toLowerCase().includes(q)||a.some(match)))results.push({i,t:a.find(match),title:m.name,right:a.length+' шт.',line:m.pins.length+' меток'});
  });
 }else{
  for(const {t,o} of checks)if(has(t,o)&&(!f||f===1&&o.review||f===2&&!o.review))
   results.push({t,o,title:'№ '+t.id+' · ['+o.tag+']',right:o.review?'Сверить':'Уточнено',line:kind(o)+' · кадр '+o.shot});
 }
 if(number)results.sort((a,b)=>Number(b.t?.id===+q)-Number(a.t?.id===+q));
 limit=120;$('list').scrollTop=0;renderList();
}
function renderList(){
 $('counter').textContent='Найдено '+fmt(results.length);
 $('list').innerHTML=results.slice(0,limit).map(({t,i,o,tag:v,title,right,line},n)=>{
  const chosen=tab==='models'?i===model:tab==='review'?o===object:tab==='allies'?state===t&&tag===v:focus&&state===t;
  return `<button data-index="${n}" class="${chosen?'selected':''}"><div class="row"><b>${title}</b><span style="color:${o?.review?'#ffcf77':t?.s===1?activeColor(t):'#a6bfce'}">${right}</span></div><small>${line}</small></button>`;
 }).join('')+(results.length>limit?'<button id="more">Показать ещё ↓</button>':'')||'<p>Совпадений нет</p>';
}
function choose(item){
 if(!item)return;
 if(item.t)state=item.t;
 model=item.i??(state.model>=0?state.model:model);
 object=item.o||null;tag=item.tag||'';focus=true;
 renderList();detail();fit();route();
}
function save(url,file){
 const a=document.createElement('a');a.href=url;a.download=file;a.click();
}
function openImage(url,title,file){
 $('image').className='';$('image').src=url;$('photoTitle').textContent=title;
 $('save').href=url;$('save').download=file;$('photo').showModal();
}
function act(a){
 if(a.startsWith('go'))return go('world',byId.get(+a.slice(2)));
 if(a==='photo')return openImage(source('map-'+state.id),'Штат № '+state.id,state.id+'.jpg');
 if(a==='close')return go('world');
 if(a==='reset')return go('allies',state);
 if(a==='focus')return zoomObject();
 if(a==='svg')return save(modelSource(model),models[model].name+'.svg');
 if(a==='png'){
  const im=new Image();im.onload=()=>{
   const c=document.createElement('canvas');c.width=5280;c.height=3760;c.getContext('2d').drawImage(im,0,0,c.width,c.height);
   save(c.toDataURL(),models[model].name+'.png');
  };im.src=modelSource(model);return;
 }
 if(heading[a])go(a,state);
}
card.onclick=e=>{const a=e.target.closest('button')?.dataset.act;if(a)act(a)};
$('tabs').onclick=e=>{const t=e.target.dataset.tab;if(t)go(t,state)};
$('list').onclick=e=>{
 if(e.target.id==='more'){limit+=120;renderList();return}
 choose(results[e.target.closest('button')?.dataset.index]);
};
$('q').oninput=$('filter').onchange=refresh;
$('search').onsubmit=e=>{e.preventDefault();choose(results[0])};
$('plus').onclick=()=>zoom(1.6);$('minus').onclick=()=>zoom(1/1.6);
$('fit').onclick=()=>{if(tab==='world'){focus=false;detail();renderList()}fit()};
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-Math.max(-240,Math.min(240,e.deltaY))*.002),e.offsetX,e.offsetY)};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.offsetX,y:e.offsetY,cx,cy}};
canvas.onpointermove=e=>{if(drag){cx=drag.cx+(drag.x-e.offsetX)/scale;cy=drag.cy+(drag.y-e.offsetY)/scale;queue()}};
canvas.onpointercancel=()=>{drag=null};
canvas.onpointerup=e=>{
 const x=e.offsetX,y=e.offsetY,d=drag;drag=null;
 if(!d||Math.hypot(d.x-x,d.y-y)>6)return;
 if(tab==='world'){
  const a=cx+(x-width/2)/scale,b=(cy+(y-centerY())/scale)/.7073;
  const t=states.find(t=>Math.abs(t.x-a)+Math.abs(t.y-b)<=1);
  if(t)choose({t});
 }else if(tab!=='models'){
  const hit=visiblePins.map(p=>[Math.hypot(p.x-x,p.y-y),p.o]).sort((a,b)=>a[0]-b[0])[0];
  if(hit&&hit[0]<14){object=hit[1];detail();renderList()}
 }
};
$('export').onclick=()=>$('downloads').showModal();
$('note').textContent='Съёмка '+db.first+' — '+db.last+' · '+db.resolution+'. Совпадающие теги в разных штатах могут принадлежать разным союзам. Пустая выборка не доказывает отсутствие захватов.';
for(const [file,create] of Object.entries(tables)){
 const button=document.createElement('button');button.textContent=file+' ↓';
 button.onclick=()=>{const url=URL.createObjectURL(new Blob([create()],{type:'text/csv;charset=utf-8'}));save(url,file);setTimeout(()=>URL.revokeObjectURL(url),5000)};
 $('files').append(button);
}
for(const button of document.querySelectorAll('.close'))button.onclick=()=>button.closest('dialog').close();
$('image').onclick=()=>$('image').classList.toggle('large');
new ResizeObserver(resize).observe($('stage'));
const [start,id]=location.hash.slice(1).split('/');
go(Object.hasOwn(heading,start)?start:'world',byId.get(+id));resize();
