const {mesh,graph,xy}=require('./outline.cjs'),n=65;
const key=(x,y)=>x+','+y;
function clean(edges,thr){
 let g=graph(edges,thr);
 let visited=new Set(),groups=[];
 for(let seed of g.lines){
  if(visited.has(seed))continue;
  let set=[seed];visited.add(seed);
  for(let t of set)for(let k of [key(t.x,t.y),key(t.x2,t.y2)])for(let e of g.vert[k])if(!visited.has(e)){visited.add(e);set.push(e)}
  groups.push(set);
 }
 groups.sort((a,b)=>b.length-a.length);
 let t=graph(groups[0],0),top=t.lines.length;
 while(t.loose.length){
  let tips=new Set(t.loose.map(k=>t.vert[k][0]));
  t=graph(t.lines.filter(e=>!tips.has(e)),0)
 }
 return {...t,trim:top-t.lines.length,extra:groups.slice(1,4).map(g=>g.length)}
}
function polygons(lines){
 let barrier=new Set(lines.map(e=>[e.x,e.y,e.z].join(','))),seen=new Set(),pp=[],idx={};
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  if(seen.has(key(i,j)))continue;
  let group=[],todo=[[i,j]];
  for(let [x,y] of todo){
   let k=key(x,y);if(x<0||y<0||x>=n||y>=n||seen.has(k))continue;
   seen.add(k);idx[k]=pp.length;group.push([x,y]);
   for(let [a,b] of [[1,0],[0,1],[-1,0],[0,-1]])if(!barrier.has([x+Math.max(a,0),y+Math.max(b,0),a?0:1].join(',')))todo.push([x+a,y+b])
  }
  pp.push(group)
 }
 return {pp,idx};
}
if(require.main===module)for(let k=0;k<5;k++){
 const s=mesh(k);
 let a=[];
 for(let u of k===0?[.05,.08,.10,.12,.15,.17,.19,.2,.22,.24]:[.34,.4,.45,.5,.53,.55,.57,.59,.63,.69]){
  let t=clean(s,u),q=polygons(t.lines),non=q.pp.slice(1);
  a.push([u,t.faces,Math.min(...non.map(a=>a.length)),t.trim].join(':'))
 }
 console.log(k,a.join(' '));
}
module.exports={clean,polygons};
