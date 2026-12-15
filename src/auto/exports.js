'use strict';
function exportsForAtlas(db,grid){
 const table=lines=>'\ufeff'+lines.map(columns=>columns.map(v=>String(v??'')).map(v=>/[;"\r\n]/.test(v)?'"'+v.replaceAll('"','""')+'"':v).join(';')).join('\r\n')+'\r\n';
 const label=t=>t.s===2?'Руины':t.s===0?'Ожидает съёмки':db.models[t.model]?.name||t.why||'Без макета';
 const kind=o=>db.kinds[o.kind]?.[0]||'Не определён';
 const cells=new Map(db.states.map(t=>[[t.x,t.y].join(),t.id]));
 const neighbours=t=>[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y])=>cells.get([t.x+x,t.y+y].join()));
 const objects=t=>t.objects.map(o=>[t.id,'['+o.tag+']',kind(o),o.rank||'',o.n,o.shot,o.time,o.x/100,o.y/100,o.review?'проверить':'',o.reason||'']);
 const counts=t=>{
  const result=new Map();
  for(const o of t.objects){
   const rec=result.get(o.tag)||{tag:o.tag,count:0,arc:0,review:0};
   rec.count++;if(o.kind===0)rec.arc++;if(o.review)rec.review++;result.set(o.tag,rec);
  }
  return [...result.values()].sort((a,b)=>b.count-a.count||a.tag.localeCompare(b.tag));
 };
 const headers=['Штат','Союз','Объект','Уровень','Кадров','Кадр','Время','X %','Y %','Статус','Сверка'];
 const tables={
 'Штаты.csv':()=>table([['Штат','Статус','X','Y','СЗ','СВ','ЮЗ','ЮВ','Макет','Совпадение с эталоном %','Кадров','Время','Объектов','Комментарий'],
  ...db.states.map(t=>[t.id,t.status,t.x,t.y,...neighbours(t),label(t),t.confidence,t.count,t.at,t.objects.length,t.why])]),
 'Союзы.csv':()=>table([['Штат','Союз','Объектов','Аркадия','Проверить','Время'],
  ...db.states.flatMap(t=>counts(t).map(k=>[t.id,'['+k.tag+']',k.count,k.arc,k.review,t.at]))]),
 'Захваты.csv':()=>table([headers,...db.states.flatMap(objects)]),
 'Сверка.csv':()=>table([[...headers,'Исходный тег'],...db.states.flatMap(t=>{
  const rows=objects(t);
  return t.objects.flatMap((o,i)=>o.proof!=null?[[...rows[i],'['+o.old+']']]:[]);
 })]),
 'Макеты.csv':()=>table([['Макет','Тип','Уровень','X','Y'],...db.models.flatMap(m=>m.pins.map(([k,r,x,y])=>[m.name,db.kinds[k][0],r||'',x,y]))])
 };
 function svg(i){
  const m=db.models[i];
  const dots=m.pins.map(([k,r,x,y])=>{
   const [name,color]=db.kinds[k];
   return `<g transform="translate(${x} ${y})"><title>${name} ${r||''}</title><circle fill="${color}" r="${k===0?26:17}" stroke="#fff" stroke-width="2"/><text y="7" text-anchor="middle" fill="#fff" font-size="21" font-weight="700">${r||'★'}</text></g>`;
  }).join('');
  const legend=[...new Set(m.pins.map(a=>a[0]))].sort((a,b)=>a-b).map((k,j)=>{
   const [name,color]=db.kinds[k];
   return `<g transform="translate(${j<5?68:2120} ${1600+j%5*51})"><circle r="15" fill="${color}"/><text x="29" y="9" font-size="26" fill="#163347">${name}</text></g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="2640" height="1880" viewBox="0 0 2640 1880" font-family="Segoe UI,Arial,sans-serif"><rect width="2640" height="1880" fill="#f3f7f6"/><text x="52" y="72" font-size="25" fill="#007668">TILES SURVIVE   /   ${db.date}</text><text x="52" y="139" font-size="43" font-weight="700" fill="#142d42">${m.name}</text><text x="52" y="189" font-size="25" fill="#456275">${m.observed?'Положение подписей первого штата группы':'Типовая схема · границы приблизительные'}</text>${m.observed?grid.split('\n')[0]:grid}${dots}${legend}</svg>`;
 }
 return {tables,svg,kind,counts,neighbours,label};
}
if(typeof module!=='undefined')module.exports=exportsForAtlas;
