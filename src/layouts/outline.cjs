const C=require('./consensus.json'),fs=require('fs');
function mesh(k,threshold=[.14,.47,.42,.42,.46][k]){
 const n=65,g=C[k],edges=[];
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  for(let z=0;z<2;z++){
   let f=2*i+260*j+z*16900;
   let a=g[f],b=g[f+(z===0?130:1)];
   let x2=i+z,y2=j+1-z;
   let left=z===0?[i-1,j]:[i,j-1],right=[i,j];
   edges.push({x:i,y:j,z,x2,y2,left,right,a,b,s:(a+b)*.5});
  }
 }
 return edges;
}
function graph(edges,th){
 let vert={},lines=edges.filter(t=>t.s>th);
 for(let t of lines)for(let [x,y] of [[t.x,t.y],[t.x2,t.y2]])(vert[x+','+y]??=[]).push(t);
 let loose=Object.keys(vert).filter(k=>vert[k].length===1),cnt=Object.keys(vert).length;
 return {loose,vert,lines,cnt,faces:lines.length-cnt+1}
}
const xy=(x,y)=>[Math.round(1057+(x+y-65)*16.14),Math.round(744+(x-y)*11.42)];
if(require.main===module){
 let dump=[];
 for(let k=0;k<5;k++){
  let t=[.14,.45,.45,.45,.45][k],edges=mesh(k);
  let h=(k===0?[.06,.1,.15,.2]:[.16,.27,.39,.45,.55,.72]).map(t=>{let q=graph(edges,t);return [t,q.faces,q.loose.length]});
  console.log(k,h.map(t=>t.join(':')).join(' '));
  dump.push(...edges.map(e=>[k,e.x,e.y,e.z,e.a,e.b].join(';')))
 }
 fs.writeFileSync('work/check-edges.csv',dump.join('\n'));
}
module.exports={mesh,graph,xy};
