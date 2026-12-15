'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const {media,read,check}=require('./survey.cjs');
const {split}=require('../Alliances/learn-tags.cjs');
const {idx}=require('../Alliances/group-tags.cjs');

const offset={'База природного газа':44.38,'Бастион':23.18,'Аркадия':18.74,'Портовый бастион':31.72,
 'Завод':12.43,'Городок':16,'Деревня':15.79,'Мегаполис':19.38,'Центр исследований':34.70,'Военная база':23.56};
function target(s,model,t,word,rank){
 let best=6,point=null;
 if(!model||model.observed)return null;
 for(const p of model.pins){
  const name=s.kinds[p[0]][0];
  if(!offset[name]||word&&word!==name||!word&&rank!==p[1])continue;
  const x=t.x+(offset[name]+(t.W-56)/7.88)*(1-.000167*((t.Y+11.5)/3.941-181));
  const dist=Math.max(Math.abs(x-p[2]+1311.5)*.68,Math.abs(t.y-p[3]+938.4));
  if(dist<best){point=p;best=dist}
 }
 return point;
}
function segments(t){
 const b=Buffer.from(t.px,'base64'),W=t.W,ink=Array(W).fill(0);
 for(let i=0;i<30*W;i++)ink[i%W]+=idx(b,i);
 const spans=split({ink,W});
 if(spans.length===3)return spans;
 // A touching neighbour can join two glyphs along the baseline. Look for an
 // isolated vertical stem in the expected slot, then measure it on the raw frame.
 const runs=[];
 for(let x=7;x<W-6;x++){
  if(ink[x]<16||ink[x]>21)continue;
  const start=x;
  while(x+1<W-6&&ink[x+1]>=16&&ink[x+1]<=21)x++;
  if(x-start>=1&&x-start<=4)runs.push([start,x]);
 }
 return [0,1,2].map(i=>{
  const choices=runs.filter(([a,b])=>i===0?a<=11:i===2?b>=W-12:a>12&&b<W-12);
  if(choices.length!==1)return [0,0];
  const [a,b]=choices[0];
  return b-a===1?[a-1,b]:[a,b];
 });
}
function runCached(s,cache,mode,manifest,output,token){
 const key=crypto.createHash('sha256').update('auto-check-2').update(token).update(manifest).digest('hex');
 if(fs.existsSync(mode+'.key')&&read(mode+'.key')===key&&output.every(f=>fs.existsSync(f)))return;
 fs.writeFileSync(mode+'.tsv',manifest);
 media(s,cache,mode);
 fs.writeFileSync(mode+'.key',key);
}
function letters(s,cache,groups,token){
 const buckets=new Map(),measure=[];
 for(const g of groups){
  if(!/[Il]/.test(g.tag))continue;
  const key=g.id+':'+g.tag.replaceAll('l','I');
  if(!buckets.has(key))buckets.set(key,{name:key.split(':')[1],rows:[],obs:[[],[],[]]});
  buckets.get(key).rows.push(g);
 }
 const votes=[];
 for(const bucket of buckets.values()){
  for(const g of bucket.rows){
   const rec=g.votes=[[],[],[]];
   for(const t of g.arr){
    if(t.tag.replaceAll('l','I')!==bucket.name||t.err>12)continue;
    const seg=segments(t);
    if(seg.length!==3)continue;
    for(let i=0;i<3;i++){
     if(bucket.name[i]!=='I')continue;
     const [a,b]=seg[i];
     if(b-a<2||b-a>4)continue;
     measure.push([votes.length,g.id,t.n,t.X,t.Y,t.W,a,b].join('\t'));
     votes.push([rec[i],bucket.obs[i]]);
    }
   }
  }
 }
 if(!measure.length){
  for(const bucket of buckets.values())for(const g of bucket.rows)g.review=true;
  return;
 }
 console.log('Сравнение похожих букв • '+measure.length+' наблюдений');
 runCached(s,cache,'measure',measure.join('\n'),['measured.tsv'],token);
 for(const l of read('measured.tsv').split(/\r?\n/).filter(Boolean)){
  const [i,d]=l.split('\t').map(Number);
  for(const arr of votes[i])arr.push(d<2.1?'l':'I');
 }
 for(const bucket of buckets.values())for(const g of bucket.rows){
  const tag=Array.from(g.tag);
  let uncertain=false;
  for(let i=0;i<3;i++){
   if(bucket.name[i]!=='I')continue;
   const own=g.votes[i],all=bucket.obs[i],votes=own.length?own:all;
   if(!votes.length||new Set(votes).size>1||(!own.length&&all.length<3)){uncertain=true;continue}
   tag[i]=votes[0];
  }
  g.review=uncertain||g.arr.some(t=>t.tag.replaceAll('l','I')!==bucket.name);
  g.tag=tag.join('');
 }
}

function recognize(s,cache){
 process.env.ATLAS_SURVEY=s.dir+path.sep;
 process.env.ATLAS_NORMAL_WIDTH=String(s.normalWidth);
 process.env.ATLAS_NORMAL_RATIO=String(1398/Math.floor(.68*s.h));
 const {parse,groups}=require('../Alliances/collect-tags.cjs');
 const token=s.live.map(t=>read('work/native/'+t.id+'.ok')).join('');
 const batches=new Map();
 for(const t of s.live){
  const group=groups(parse(t.id));
  for(const g of group)g.initial=g.tag;
  batches.set(t.id,group);
  if(batches.size%50===0)console.log('Чтение тегов • '+batches.size+' / '+s.live.length);
 }
 const all=Array.from(batches.values()).flat();
 letters(s,cache,all,token);
 const proof=[];
 let merged=0;
 for(const t of s.live){
  const model=s.models[t.model],seen=new Map();
  for(const g of batches.get(t.id)){
   const r=g.sample,pin=target(s,model,r,g.word,g.rank);
   const actions=[];
   if(g.tag!==g.initial)actions.push('уточнена буква');
   if(pin){
    if(!g.word){g.word=s.kinds[pin[0]][0];actions.push('тип по макету')}
    if(!g.rank&&pin[1]){g.rank=pin[1];actions.push('уровень по макету')}
    if(pin[1]&&g.rank&&pin[1]!==g.rank){g.review=true;actions.push('уровень отличается')}
    const old=seen.get(pin);
    if(old&&old.tag===g.tag&&old.word===g.word&&old.rank===g.rank){
     old.arr.push(...g.arr);old.review=old.review||g.review;old.actions.push('совмещены дубли');merged++;continue;
    }
    if(old&&old.tag!==g.tag){old.review=g.review=true;old.actions.push('разные теги');actions.push('разные теги')}
    seen.set(pin,g);
   }
   if(!g.word||(!g.rank&&g.word!=='Аркадия'))g.review=true;
   if(g.review)actions.push('проверить подпись');
   g.actions=actions;
   t.objects.push(g);
  }
  t.objects=t.objects.map(g=>{
   const r=g.sample;check(/^[A-Za-z0-9]{3}$/.test(g.tag),'Неверный формат тега.');
   const x=Math.round(10000*(1278+r.x)/2556),y=Math.round(10000*(904+r.y)/1808);
   const o={tag:g.tag,kind:s.kinds.findIndex(k=>k[0]===g.word),rank:g.rank||0,
    x,y,n:new Set(g.arr.map(a=>a.n)).size,shot:r.n,time:r.time.match(/\d\d:\d\d:\d\d/)?.[0]||''};
   if(g.review||g.actions.length){
    Object.assign(o,{old:g.initial,review:!!g.review,reason:[...new Set(g.actions)].join(', '),proof:proof.length});
    proof.push([o.proof,t.id,r.n,r.X,r.Y].join('\t'));
   }
   return o;
  });
 }
 console.log('Захваты • '+(all.length-merged)+' записей, объединено повторов '+merged+', фрагментов для сверки '+proof.length);
 if(proof.length)runCached(s,cache,'proof',proof.join('\n'),Array.from({length:Math.ceil(proof.length/64)},(_,i)=>'proof/'+i+'.jpg'),token);
 s.pages=Math.ceil(proof.length/64);
 return s;
}
module.exports={recognize,target};
