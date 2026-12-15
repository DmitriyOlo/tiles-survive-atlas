const fs=require('fs'),{defs}=require('./map-types.json'),rows=require('./spots.json');
for(let t of rows)t.e=fs.readFileSync('work/grids/'+t.id+'.edge');
const refs=defs.slice(0,5).map((d,i)=>rows.find(t=>t.id===d[2]));
const N=130,N2=N*N;
function matched(aa,bb,dx=13,dy=9){
 let yes=0;
 for(let a of aa)if(bb.some(b=>Math.abs(a.x-b.x)<=dx&&Math.abs(a.y-b.y)<=dy))yes++;
 return Math.min(1,yes/Math.min(aa.length,bb.length));
}
const win=s=>s.indexOf(Math.max(...s));
for(let t of rows){
 t.c=refs.map(r=>matched(t.spots,r.spots));
 t.seed=win(t.c);
}
function consensus(group){
 let p=new Float32Array(N2*3);
 for(let t of group)for(let u=0;u<p.length;u++)p[u]+=t.e[u]>=(u>=N2*2?12:7)?1:0;
 for(let u=0;u<p.length;u++)p[u]/=group.length;
 return p;
}
function edgeScore(t,p){
 let xy=0,x=0,y=0;
 for(let u=0;u<2*N2;u++){
  if((u<N2?u:Math.floor(u/N))%2||t.e[u]<8)continue;
  xy+=p[u];x++;
 }
 return xy/Math.max(1,x);
}
const groups=refs.map((_,k)=>rows.filter(t=>t.seed===k));
const edge=groups.map(g=>consensus(g));
for(let t of rows)t.f=edge.map(p=>edgeScore(t,p));
function anchors(g){
 let bins=[];
 for(let t of g)for(let r of t.spots){
   let p=bins.find(q=>Math.abs(q.x-r.x)<11&&Math.abs(q.y-r.y)<7);
   if(!p){p={x:r.x,y:r.y,claims:[],ids:new Set()};bins.push(p)}
   if(p.ids.has(t.id))continue;
   p.ids.add(t.id);p.claims.push([t.id,r.frame,r.r,r.red,r.w,r.x,r.y]);
   p.x+=(r.x-p.x)/p.claims.length;p.y+=(r.y-p.y)/p.claims.length;
 }
 bins.sort((a,b)=>b.ids.size-a.ids.size);
 return bins.map(({x,y,claims,ids})=>({x,y,v:ids.size/g.length,claims})).filter(t=>t.v>=.07)
}
let points=groups.map(anchors);
for(let t of rows){
 t.h=points.map(a=>matched(t.spots,a.filter(p=>p.v>=.44)));
 t.best=win(t.h);
}
for(let k=0;k<5;k++){
 const g=groups[k],p=points[k],min=r=>Math.min(...r).toFixed(2),max=r=>Math.max(...r).toFixed(2);
 let e=edge[k],hist=[0,0,0,0,0],minmax=[];
 for(let i=0;i<2*N2;i++)if((i<N2?i:Math.floor(i/N))%2===0)hist[Math.floor(e[i]*4)]++;
 console.log(k,'states',g.length,'positions', [0.1,.3,.44,.60,.8,.95].map(x=>p.filter(t=>t.v>=x).length),'match',min(g.map(t=>t.h[k])),max(g.map(t=>Math.max(...t.h.filter((_,i)=>i!==k)))),'edges',hist,'bound',min(g.map(t=>t.f[k])),max(g.map(t=>t.f[k])),'disagree',g.filter(t=>win(t.f)!==k).map(t=>t.id).slice(0,6));
}
console.log('changed',rows.filter(a=>a.k!==a.best||a.seed!==a.k).map(a=>a.id));
fs.writeFileSync('work/hd-groups.json',JSON.stringify(rows.map(({id,k,c,seed,h,best,f})=>({id,k,c,seed,h,best,f}))));
fs.writeFileSync('work/anchors.json',JSON.stringify(points));fs.writeFileSync('work/consensus.json',JSON.stringify(edge.map(v=>Array.from(v,x=>+x.toFixed(3)))));
