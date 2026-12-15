const fs=require('fs'),D='work/native/';
const get=(p)=>fs.readFileSync(p,'utf8').trim().split(/\r?\n/).filter(Boolean);
const idx=(b,i)=>(b[i>>3]>>(i%8))&1;
function decode(line){
 let z=line.split('\t');
 let [id,n,r,xx,yy,w,h,row,_,edge,l,end,y,q]=z.map(Number);
 let item={id,n,r,xx,yy,w,h,row,clr:z[8],edge,l,end,y,q,raw:z};
 if(l<0)return item;
 let b=Buffer.from(z[14],'base64'),W=end-l+6;
 let ink=Array(W).fill(0),runs=[],start=-1;
 for(let x=0;x<W;x++){
  for(let j=0;j<30;j++)ink[x]+=idx(b,j*W+x);
  if(ink[x]&&start<0) start=x;
  if((!ink[x]||x===W-1)&&start>=0){runs.push([start,x-(ink[x]?0:1)]);start=-1}
 }
 let sum=ink.reduce((a,b)=>a+b),top=0;for(let i=0;i<2*W;i++)top+=idx(b,i);
 let inside=ink.slice(6,W-6),sp=inside.filter(x=>x===0).length;
 return {...item,W,ink,b,runs,top,sum,sp};
}
const tally=x=>x.reduce((t,y)=>{t[y]=(t[y]||0)+1;return t},{});
const read=id=>get(D+id+'.tsv').map(decode);
const ids=()=>fs.readdirSync(D).filter(n=>n.endsWith('.tsv')).map(n=>Number(n.split('.')[0])).sort((a,b)=>a-b);
module.exports={get,read,idx,tally,ids};
