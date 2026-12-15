const fs=require('fs'),assert=require('assert').strict,base='MapSurveyHD/HD-20261215-024625-a747/',dir='outputs/Макеты-карт/';
const {defs,out}=require('./map-types.json'),H=require('./hd-groups.json'),S=require('./sea-variants.json'),G=require('./pinpoints.json'),A=require('./anchors.json');
const {mesh}=require('./outline.cjs'),{clean,polygons}=require('./mesh.cjs');
const survey=fs.readFileSync('outputs/'+base+'Список.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(';'));
fs.mkdirSync(dir,{recursive:true});
const save=(name,text)=>fs.writeFileSync(name,text);
const csv=(head,rows)=>'\ufeff'+[head,...rows].map(a=>a.map(v=>String(v??'')).join(';')).join('\r\n')+'\r\n';
const join=t=>t.join(' '),round=x=>Math.round(x*10)/10;
let kinds=[
 ['Аркадия','#92411b','star'],['Деревня','#09796c','circle'],['Завод','#28669e','square'],['Городок','#6650a3','circle'],['Мегаполис','#a43b66','square'],['Центр исследований','#08748e','hex'],['Военная база','#a04516','hex'],['Бастион','#31465a','hex'],['Торговый пост','#ae4811','diamond'],['База природного газа','#007d71','circle'],['Океанский город','#1663a0','circle'],['Портовый бастион','#404267','hex']
];
const postLevels=[2,1,3,3,2,1,5,4,5,4,1,2,3,4,5,5,2,3,4,1];
const posts=A[2].filter(q=>q.v>.45&&!q.claims.some(c=>c[3]));
assert.equal(posts.length,20);
function pins(k,v){
 let list=k===4?S[v].pins.concat([{w:'Аркадия',rank:0}]):G[k].pp.slice();
 if(k===2)list=list.concat(posts.map((q,i)=>({...q,w:'Торговый пост',rank:postLevels[i]})));
 let ans=list.map(p=>{
   const i=kinds.findIndex(d=>d[0]===p.w);
   assert(i>=0&&(i===0||p.rank>0));
   return [i,p.rank,i===0?1320:round(1320+p.x-8.5),i===0?940:round(940+p.y-1.6)];
 }).sort((a,b)=>a[3]-b[3]||a[2]-b[2]);
 for(let [i,p] of ans.entries())for(let j of ans.slice(i+1))assert(Math.hypot(j[2]-p[2],j[3]-p[3])>(k===2?34:49));
 return ans;
}
let models=[],states=[];
const names=['01-Города-А','02-Города-Б','03-Города-и-бастионы','04-Газовые-базы','05-Морская'];
for(let j=0;j<12;j++){
 const k=Math.min(j,4),v=j-4,name=defs[k][0],side=v<0?'':S[v].side;
 let ids=H.filter(t=>t.best===k&&(v<0||S[v].ids.includes(t.id))).map(t=>t.id).sort((a,b)=>a-b);
 let pp=pins(k,v);
 models.push({j,k,name,side,ids,pp,file:names[k]+(v<0?'':'-'+(v+1)+'-'+side.replaceAll(' ','-'))+'.svg',ref:ids.includes(defs[k][2])?defs[k][2]:ids[0]});
}
const list=[];
for(let row of survey){
 const id=+row[0],h=H.find(t=>t.id===id),k=h?h.best:5,d=models.find(t=>t.ids.includes(id));
 assert.equal(k,out[id-1]);assert.equal(!!h,row[3]==='готово');assert.equal(k<5,!!d);
 let score=h?round(100*h.h[k]):'',runner=h?round(100*Math.max(...h.h.filter((v,i)=>i!==k))):'';
 states.push([id,k,d?.j??-1,row[7].slice(0,19),score]);
 list.push([id,defs[k][0],d?.side||'',k===5?'Руины':'Снят',row[5],row[6].slice(0,19),row[7].slice(0,19),score,runner,d?'Макеты-карт/'+d.file:'',d?base+row[8]:'']);
}
assert.equal(states.length,1117);assert.equal(new Set(models.flatMap(d=>d.ids)).size,448);
let types=csv(['Штат','Тип карты','Торговые посты на морской карте','Статус','Кадров HD','Первый кадр МСК','Последний кадр МСК','Совпадение позиций (%)','Второй результат (%)','Макет','Панорама HD'],list);
save('outputs/Типы-карт-HD.csv',types);
const groups=defs.map(([label],k)=>({label,ids:states.filter(t=>t[1]===k).map(t=>t[0])}));
const text='ШТАТЫ ПО ТИПАМ КАРТ  /  15.12.2026  /  МСК\r\n448 штатов с HD-снимками, 669 руин. Всего 1 117.\r\n\r\n'+groups.map(({label,ids},k)=>label+'  ·  '+ids.length+'\r\n'+ids.join(', ')+(k===4?'\r\n\r\n'+S.map(t=>'Торговые посты '+t.side+'  ·  '+t.ids.join(', ')).join('\r\n'):'')).join('\r\n\r\n')+'\r\n';
save('outputs/Штаты-по-картам-HD.txt','\ufeff'+text);
save(dir+'Штаты.txt','\ufeff'+text);
save(dir+'Штаты.csv',csv(['Штат','Тип карты','Посты на морской карте','Макет'],list.map(t=>[...t.slice(0,3),t[9].split('/').pop()])));
const lines=clean(mesh(2),.5).lines,{pp,idx}=polygons(lines);
assert.equal(pp.length,112);
const vertex=(x,y)=>[round(1320+(x+y-65)*19.65),round(940+(x-y)*13.894)];
const segments=lines.map(e=>[...vertex(e.x,e.y),...vertex(e.x2,e.y2),+(idx[e.left]===0||idx[e.right]===0)]);
let fills=[];
for(let [n,g] of pp.entries()){
 if(n===0)continue;
 const by=new Map();
 for(let [x,y] of g)for(let [dx,dy,a,b,c,d] of [[0,-1,x,y,x+1,y],[1,0,x+1,y,x+1,y+1],[0,1,x+1,y+1,x,y+1],[-1,0,x,y+1,x,y]]){
  if(idx[[x+dx,y+dy]]===n)continue;
  by.set(a+','+b,[c,d]);
 }
 const first=by.keys().next().value,poly=[];let z=first;
 do {poly.push(vertex(...z.split(',').map(Number)));const next=by.get(z);by.delete(z);z=next.join(',')}while(z!==first);
 assert.equal(by.size,0);
 fills.push([n===idx['32,32']?'#fae2ad':(n%2?'#ffffff':'#f6faf9'),poly.filter(([x,y],i)=>{let [a,b]=poly[(i+poly.length-1)%poly.length],[c,d]=poly[(i+1)%poly.length];return Math.abs((x-a)*(d-y)-(c-x)*(y-b))>28})]);
}
const polygon=p=>p.map(a=>a.join(',')).join(' ');
function linePaths(outer){return segments.filter(a=>a[4]===outer).map(([x,y,a,b])=>'M'+x+' '+y+'L'+a+' '+b).join('')}
const diamond=[[1320,36],[2598,940],[1320,1844],[42,940]];
const grid=`<polygon points="${polygon(diamond)}" fill="#d9e8ea" stroke="#698a96" stroke-width="3" stroke-dasharray="12 7"/>
<g id="borders">${fills.map(([fill,poly])=>`<polygon points="${polygon(poly)}" fill="${fill}"/>`).join('')}
<path stroke="#819da7" stroke-width="2.3" fill="none" d="${linePaths(0)}"/><path stroke="#4a7382" stroke-width="3.3" fill="none" d="${linePaths(1)}"/></g>`;
function shape(s,r){
 if(s==='circle')return `<circle r="${r}"/>`;
 if(s==='square')return `<rect x="${-r*.9}" y="${-r*.9}" width="${r*1.8}" height="${r*1.8}" rx="${r*.18}"/>`;
 let [n,m]=s==='star'?[10,1.3]:s==='hex'?[6,1.08]:[4,1.22];
 return `<polygon points="${polygon(Array.from({length:n},(_,i)=>{let th=i*2*Math.PI/n,t=m*r*(n===10&&i%2?.54:1);return [round(t*Math.sin(th)),round(-t*Math.cos(th))]}))}"/>`;
}
function icon(i,l,x,y,r){
 const [name,color,s]=kinds[i];
 return `<g class="point o${i} l${l}" transform="translate(${x} ${y})"><title>${name}${l?' · '+l+' ур.':''}</title><g stroke="white" stroke-width="1.9" stroke-linejoin="round" fill="${color}">${shape(s,r)}</g>${l?`<text class="level" fill="white" text-anchor="middle" font-weight="700" font-size="${round(r*1.15)}" y="${round(r*.39)}">${l}</text>`:''}</g>`;
}
function svg(d){
 let r=d.k===2?15.7:d.k===4?21:23;
 let typical=kinds.map((z,i)=>[i,d.pp.filter(p=>p[0]===i).length]).filter(z=>z[1]);
 let legend=typical.map(([i,count],a)=>{
   let cut=Math.ceil(typical.length/2),x=a<cut?74:2130,y=1772-((a<cut?cut:typical.length)-a-1)*52;
   return icon(i,0,x,y,17)+`<text x="${x+32}" y="${y+9}" font-size="26" fill="#193949" font-weight="600">${kinds[i][0]} · ${count}</text>`;
 }).join('');
 const title=d.name+(d.side?' · посты '+d.side:'');
 const cap=d.j<0?'ОБЩАЯ СЕТКА':d.k===4?'05   /   ВАРИАНТ 0'+(d.j-3):'0'+(d.j+1)+'   /   МАКЕТ';
 return `<svg xmlns="http://www.w3.org/2000/svg" width="2640" height="1880" viewBox="0 0 2640 1880" font-family="Segoe UI,Arial,sans-serif" role="img" aria-label="${title}">
<title>${title}</title><desc>Схема по снимкам 15 декабря 2026 года. Положение границ и центров подписей приблизительное. Цвет обозначает вид объекта, цифра — уровень.</desc>
<rect width="2640" height="1880" fill="#eef4f3"/>
<g id="head">
<text x="60" y="75" font-size="23" letter-spacing="3.5" font-weight="700" fill="#107064">TILES SURVIVE   /   ${cap}</text>
<text x="56" y="151" font-size="59" font-weight="700" fill="#132f40">${d.name}</text>
<text x="60" y="203" font-size="29" fill="#385e6a">${d.side?'Торговые посты '+d.side+'  ·  ':''}${d.j<0?'Контуры территорий':d.pp.length+' объектов'}</text>
<text x="2578" y="80" text-anchor="end" font-size="27" font-weight="600" fill="#193949">15.12.2026   /   HD</text>
<text x="2578" y="126" text-anchor="end" font-size="25" fill="#385e6a">${d.side?'№ '+d.ids.join(', '):'Штатов в выборке  ·  '+d.ids.length}</text>
</g>
${grid}
<g id="objects">${d.pp.map(p=>icon(...p,p[0]===0?28:r)).join('')}</g>
<g id="legend">${legend}<text x="58" y="1840" font-size="22" fill="#466573">${d.j<0?'Общая геометрия без меток':'Цвет и форма — вид объекта. Цифра — уровень.'}</text>
<text x="2580" y="1840" text-anchor="end" font-size="22" fill="#466573">Схема по снимкам  ·  границы приблизительны</text></g></svg>`;
}
let blank={j:-1,k:-1,name:'Контуры штата',file:'00-Контуры.svg',pp:[],ids:H.map(t=>t.id)};
for(let d of [blank,...models])save(dir+d.file,svg(d));
const coordcsv=csv(['Тип','Торговые посты на морской карте','Макет','Объект','Уровень','X макета (0–2640)','Y макета (0–1880)'],models.flatMap(d=>d.pp.map(([i,l,x,y])=>[d.name,d.side,d.file,kinds[i][0],l||'',String(x).replace('.',','),String(y).replace('.',',')])));
save(dir+'Объекты.csv',coordcsv);
save(dir+'Прочти меня.txt','\ufeff'+[
 'Макеты карт Tiles Survive  ·  15 декабря 2026 года','',
 'Откройте «Макеты.html» в браузере. Введите номер штата или выберите тип карты. Приближайте колёсиком, удерживайте левую кнопку для перемещения. Список объектов позволяет выделить нужный вид. Кнопка PNG сохранит карту в размере 5280 × 3760.',
 'Файлы SVG открываются по отдельности и подходят для печати. В «00-Контуры.svg» оставлены только общие контуры. Для морской карты есть восемь схем, по одной для каждой позиции торговых постов.',
 'Папка PNG содержит готовые изображения 5280 × 3760. Таблица «Штаты.csv» связывает каждый штат с файлом макета. В «Объекты.csv» даны центры меток в координатах SVG. Отсчёт от левого верхнего угла, X вправо, Y вниз. Центр Аркадии — 1320, 940.',
 'Схемы восстановлены по взаимному расположению подписей и линиям территорий. Контуры общие для всех схем, границы и центры меток приблизительные. Сохранена ориентация игры. Теги союзов и цвета захвата исключены. Нумерация файлов условная, официальные сезоны не определялись.',
 'Разобрано 448 живых штатов. Ещё 669 помечены как руины по прошлой съёмке и не имеют макета.'
].join('\r\n'));
save('work/drawings.json',JSON.stringify({models,blank,groups,kinds,states,base}));
save('work/grid.svg',grid);
console.log(models.map(d=>[d.file,d.pp.length,d.ids.length].join(' · ')).join('\n'));
