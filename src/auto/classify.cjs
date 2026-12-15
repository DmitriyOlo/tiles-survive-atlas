'use strict';
const fs=require('node:fs'),path=require('node:path');
const {rows,pad}=require('./survey.cjs');
const ref=require('./reference.json');

function labels(s,t) {
 const points=[],scale=1398/Math.floor(.68*s.h);
 for(const frame of t.frames){
  const filename=path.join(s.dir,'labels',String(t.id),pad(frame[0])+'.csv');
  if(!fs.existsSync(filename))continue;
  for(const a of rows(filename)){
   const w=Number(a[3]),width=w*scale;
   if(width<150||a[7]==='1')continue;
   const v=(+a[2]+42/scale)/+frame[6]-181,u=(+a[1]+w/2-s.w/2)/+frame[6];
   const k=1/(1+v*.000167),x=+frame[4]+k*u,y=+frame[5]+k*v;
   if(!Number.isFinite(x+y)||Math.abs(x-8)/1278+Math.abs(y-1)/904>.994||Math.hypot(x-8,y-1)<45)continue;
   let p=points.find(p=>Math.abs(p.x-x)<10&&Math.abs(p.y-y)<7);
   if(!p)points.push(p={x,y,red:false,widths:[]});
   if(a[6]==='red')p.red=true;
   p.widths.push((width-91)*k+91);
  }
 }
 for(const p of points)p.width=p.widths.sort((a,b)=>a-b)[p.widths.length>>1];
 return points;
}
function similarity(points,anchors){
 const matches=new Set();
 for(const p of points){
  const i=anchors.findIndex(([x,y])=>Math.abs(p.x-x)<13&&Math.abs(p.y-y)<9);
  if(i>=0)matches.add(i);
 }
 return matches.size/Math.max(1,Math.min(points.length,anchors.length));
}
function identify(points,models) {
 const inner=points.filter(p=>Math.abs(p.x)/1278+Math.abs(p.y)/904<.965&&Math.hypot(p.x,p.y)>65&&p.width>=160);
 const scores=ref.anchors.map((group,i)=>[i,similarity(inner,group)]).sort((a,b)=>b[1]-a[1]);
 const [best,score]=scores[0],confidence=Math.round(score*100);
 if(inner.length<14)return {model:-1,confidence:0,why:'Мало подписей'};
 if(score<.58||score-scores[1][1]<.2){
  // A new group needs its own geometry. Never infer a season from the number.
  let found=models.findIndex(m=>m.observed&&similarity(inner,m.anchors)>.72&&
    Math.min(inner.length,m.anchors.length)/Math.max(inner.length,m.anchors.length)>.65);
  if(found<0){
   const anchors=inner.map(p=>[Math.round(p.x),Math.round(p.y)]);
   found=models.length;
   models.push({observed:true,name:'Новая схема '+(1+models.filter(m=>m.observed).length),group:-1,
    anchors,pins:anchors.map(([x,y])=>[ref.kinds.length-1,0,x+1312,y+938])});
  }
  return {model:found,confidence,why:'Нет надёжного совпадения с эталонами'};
 }
 if(best!==4)return {model:best,confidence};
 const posts=points.filter(p=>!p.red&&p.width>=304&&p.width<333);
 const x=posts.reduce((n,p)=>n+p.x,0),y=posts.reduce((n,p)=>n+p.y,0)*Math.SQRT2;
 if(posts.length<3||Math.hypot(x,y)<posts.length*250)
  return {model:-1,confidence,why:'Морская карта · направление постов не определено'};
 return {model:4+(Math.round(Math.atan2(y,x)*4/Math.PI)+8)%8,confidence};
}
function classify(s){
 s.models=ref.models.slice();
 for(const t of s.live){
  Object.assign(t,identify(labels(s,t),s.models));
  delete t.frames;
 }
 for(const m of s.models)if(m.observed)delete m.anchors;
 s.kinds=ref.kinds;
}
module.exports={classify,identify,labels};
