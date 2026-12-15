process.env.NATIVE=1;
const {load}=require('./decode-tags.cjs'),{ids,read,tally,idx}=require('./group-tags.cjs'),{classify,pattern}=require('./classes.cjs'),fs=require('fs');
const types=require('./type.json').map(t=>({...t,s:Float32Array.from(t.s)})),levels=require('./level.json').map(t=>({...t,s:Float32Array.from(t.s)}));
const words=['Бастион','База природного газа','База природного газа','Завод','Мегаполис','Бастион','Городок','Деревня','Городок','Деревня','Портовый бастион','Центр исследований','Военная база','Портовый бастион','Аркадия','','Аркадия','Военная база','Военная база','','Аркадия'];
const ranks=[1,3,2,4,1,4,2,2,3,3,5,5,5,6,6,2,6,5,2,5,1,6];
const {pic}=require('./learn-tags.cjs');
const pa='work/parsed2/';fs.mkdirSync(pa,{recursive:true});
function parse(id){
 let cache=pa+id+'.json';if(fs.existsSync(cache))return JSON.parse(fs.readFileSync(cache,'utf8'));
 let rows=[];
 for(let t of load(id)){
  if(t.rad>1.015||t.W>81||t.W<27)continue;
  if(t.err>20||t.name.length!=3)continue;
  let [u,e]=classify(pattern(t.raw[15],64,28),types),[v,f]=classify(pattern(t.raw[16],27,28),levels.slice(0,22));
  let word=words[u]||'',tag=t.name,rank=ranks[v]||0;
  let known=e<=48&&!!word&&((word=='Аркадия')=== (t.clr=='grey'));
  if(!known)word='';
  if(f>14||t.clr=='grey')rank=0;
  if(rank===5&&word==='Портовый бастион')word='Центр исследований';
  if(rank===2&&word==='Военная база')word='Завод';
  let x=t.xx+t.l,y=t.yy+t.origY;
  rows.push({id,n:t.n,r:t.r,x:t.x,y:t.y,cx:t.cx,tag,word,rank,clr:t.clr,err:t.err,delta:t.delta,e,f,q:t.q,edge:t.edge,X:x,Y:y,time:t.time,px:t.raw[14],W:t.W,bar:t.w,shape:t.raw[15]});
 }
 fs.writeFileSync(cache+'.tmp',JSON.stringify(rows));fs.renameSync(cache+'.tmp',cache);return rows;
}
function groups(data){
 let gg=[];
 for(let t of data){
  let g=gg.find(a=>Math.abs(a.x-t.x)<5.5&&Math.abs(a.y-t.y)<4.5);
  if(g)g.arr.push(t);else gg.push({id:t.id,x:t.x,y:t.y,arr:[t]});
 }
 let selected=[];
 for(let g of gg){
  let a=g.arr;
  function vote(k){
   let map=new Map();
   for(let t of a){
    let label=t[k];if(!label)continue;
    let score=k==='tag'?1/(1+(t.err/9)**2):1/(1+(k==='word'?t.e/18:t.f/7)**2);
    map.set(label,(map.get(label)||0)+score);
   }
   return Array.from(map).sort((a,b)=>b[1]-a[1])
  }
  let tags=vote('tag'),words=vote('word'),ranks=vote('rank'),tag=tags[0][0],rank=ranks[0]?.[0]||0,word=words[0]?.[0]||'';
  if(!word&&!rank)continue;
  let cost=t=>t.err+(t.tag!==tag?100:0)+(t.edge?2:0)+t.e*.04+(t.rank!==rank?1:0)+(t.word!==word?4:0)+.03*(120-t.q);
  let sample=a.slice().sort((x,y)=>cost(x)-cost(y))[0];
  let support=a.filter(z=>z.tag===tag),n=new Set(support.map(z=>z.n)).size,conflict=tags.length>1;
  let best=Math.min(...support.map(t=>t.err));
  if(!word&&best>12||best>15)continue;
  let review=conflict||best>=10||Math.max(...support.map(t=>t.delta))<1.6;
  selected.push({...g,tag,rank,word,n,conflict,best,review,sample});
 }
 return selected
}
function mtx(g,name){
 let b=Buffer.from(g.sample.px,'base64'),W=g.sample.W;
 return [name,W,30,Array.from({length:W*30},(_,k)=>idx(b,k)).join('')].join('\t')
}
function analyze(){
 let sets=[],byid={};let sum=0;
 for(let id of ids()){
   let r=parse(id),g=groups(r);sum+=r.length;
   byid[id]=g;sets.push(...g);
 }
 return {sets,byid,sum}
}
module.exports={parse,groups,mtx,analyze}
