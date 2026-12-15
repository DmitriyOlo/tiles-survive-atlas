const fs=require('fs'),{analyze}=require('./collect-tags.cjs'),normal=require('./tall.cjs');
const dir=process.env.ATLAS_SURVEY || 'outputs/MapSurveyHD/HD-20261215-024625-a747/',src=process.env.ATLAS_SURVEY ? require("node:url").pathToFileURL(dir).href : dir.slice(8);
const read=file=>fs.readFileSync(file,'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(';'));
let types=process.env.ATLAS_SURVEY ? [] : read(fs.existsSync('outputs/Типы-карт-HD.csv')?'outputs/Типы-карт-HD.csv':'outputs/Типы-карт.csv');
let survey=read(dir+'Список.csv');
let {sets,byid,sum}=analyze();
for(let a of Object.values(normal(sets))){
 let name=Array.from(a.k),weak=false;
 for(let i=0;i<3;i++)if(name[i]==='I'){
  if(a.means[i]>18.5)name[i]='l';
  if(!a.means[i]||Math.abs(a.means[i]-18.5)<.44||a.scores[i].length<3)weak=true;
 }
 for(let s of a.rows){
  if(name.join('')!==s.tag&&!a.means.some(x=>x))weak=true;
  if(a.means.some(x=>x))s.tag=name.join('');
  s.review=s.review||weak
 }
}
const dict=['','Аркадия','Деревня','Завод','Городок','Мегаполис','Центр исследований','Военная база','Бастион','База природного газа','Портовый бастион'];
const pretty=tag=>'['+tag+']';
const verified=process.env.ATLAS_SURVEY ? {} : require('./verified.json');
const rowKey=g=>[g.id,g.sample.n,g.sample.X,g.sample.Y].join(':');
const byCoord=new Map(sets.map(g=>[rowKey(g),g]));
for(const [coord,rec] of Object.entries(verified)){
 const g=byCoord.get(coord);
 if(!g)continue;
 if(rec.tag&&g.tag===rec.old){g.tag=rec.tag;g.review=false;g.checked=rec.old===rec.tag?'проверен':'исправлен'}
 if(rec.word&&!g.word)g.word=rec.word;
 if(rec.rank&&!g.rank)g.rank=rec.rank;
 if(rec.merge){
  const z=byCoord.get(rec.merge);
  if(z&&z.id===g.id&&z.tag===g.tag&&z.rank===g.rank&&z.word===g.word){
   z.arr.push(...g.arr);z.merged=true;g.omit=true;
  }
 }
}
let links=[],objects=[],tot={states:0,tagged:0,skip:0,tags:0,count:0,uncertain:0,arc:0,readings:0,once:0,latest:''},data=[],stats={};
tot.verified=tot.changed=tot.merged=0;
for(let row of survey){
 const [id,A,B,status,ruin,num,first,last]=row,group=byid[id],active=status==='готово'&&!!group;
 let item={id:+id,x:+A- +B,y:+A+ +B,kind:types[id-1]?.[1]||'',s:active?1:status==='пропущен'?2:0,at:active?last.slice(0,19):'',a:[]};data.push(item);
 if(item.s===2){tot.skip++;continue}
 if(!active)continue;
 tot.states++;if(last.slice(0,19)>tot.latest)tot.latest=last.slice(0,19);
 if(group.length)tot.tagged++;
 let agg={};
 for(let g of group.sort((t,u)=>t.tag.localeCompare(u.tag)||u.rank-t.rank||t.y-u.y)){
  if(g.omit)continue;
  if(g.checked)tot.verified++;
  if(g.checked==='исправлен')tot.changed++;
  if(g.merged)tot.merged++;
  if(!/^[a-zA-Z0-9]{3}$/.test(g.tag))throw Error(g.tag);
  let t=g.sample,tag=g.tag,name=g.word,rank=g.rank,kind=dict.indexOf(name);
  if(kind<0)throw Error(name);
  let key=agg[tag]??={n:0,arc:0,types:Array(dict.length).fill(0),re:0,one:0};
  key.n++;key.types[kind]++;
  if(kind===1){key.arc++;tot.arc++}
  let raw=src+'raw/'+id+'/'+String(t.n).padStart(3,'0')+'.png';
  let check=+g.review;if(check){tot.uncertain++;key.re++}
  let frames=new Set(g.arr.map(a=>a.n)).size;
  if(frames===1){tot.once++;key.one++}
  let label=pretty(tag);
  tot.count++;tot.readings+=frames;
  let cx=Math.round((1278+t.x)*2057/522),cy=Math.round((904+t.y)*2057/522);
  let a=[tag,kind,rank,frames,check,t.n,t.X,t.Y,cx,cy,t.time.slice(11,19),t.bar,g.checked||''];
  item.a.push(a);
  objects.push([id,label,name||'не определён',rank||'',check?'сверить тег':g.checked||'',frames,t.time,t.n,t.X,t.Y,cx,cy,raw]);
 }
 const all=Object.entries(agg).sort((a,b)=>b[1].n-a[1].n||a[0].localeCompare(b[0]));
 for(let [tag,k] of all){
  links.push([id,pretty(tag),k.n,k.arc?'да':'',k.re,k.one,...k.types.slice(2),k.types[0],item.at,src+'maps/'+id+'.jpg']);tot.tags++
 }
 if(!all.length)links.push([id,'',0,'',0,0,...dict.slice(2).map(()=>0),0,item.at,src+'maps/'+id+'.jpg']);
 if([1,327,1116,1117,329].includes(+id))stats[id]=[group.length,all.length,all.slice(0,3).map(([v,k])=>v+' '+k.n)];
}
const csv=(head,rows)=>'\ufeff'+[head,...rows].map(a=>a.map(v=>String(v).includes(';')?'"'+String(v).replaceAll('"','""')+'"':v).join(';')).join('\r\n')+'\r\n';
let docs=[['Союзы-по-штатам.csv',csv(['Штат','Тег','Объектов с тегом','Аркадия','Сверить тег','На одном кадре',...dict.slice(2),'Тип не определён','Снято до (МСК)','Панорама'],links)],['Захваты.csv',csv(['Штат','Тег','Объект','Уровень','Проверка','Разных кадров','Время источника','Кадр','X в кадре (пикс.)','Y в кадре (пикс.)','X на панораме (пикс.)','Y на панораме (пикс.)','Исходный PNG'],objects)]];
let pack={src,tot,dict,data};

if(fs.existsSync('outputs/Alliances/index-survey.html')){
 let body=fs.readFileSync('outputs/Alliances/index-survey.html','utf8').replace('@@PACK',()=>JSON.stringify(pack).replaceAll('<','\\u003c'));
 docs.push(['Союзы.html',body]);
}
for(let [n,v] of docs){
 fs.writeFileSync('work/'+n+'.tmp',v);
 fs.renameSync('work/'+n+'.tmp','outputs/'+n)
}
console.log('Готово. Штатов '+tot.states+', объектов '+tot.count+', для сверки '+tot.uncertain+'.\nОткрой «Союзы.html».');
