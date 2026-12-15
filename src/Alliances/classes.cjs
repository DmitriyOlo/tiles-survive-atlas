process.env.NATIVE='y';
const {load}=require('./decode-tags.cjs'),{ids,read,tally,idx}=require('./group-tags.cjs'),fs=require('fs');
function pattern(bin,w,h,l=0,r=w,step=2){
 if(!bin)return;
 const b=Buffer.from(bin,'base64');
 let s=[];
 for(let y=0;y<h;y+=step)for(let x=l;x<r;x+=step){
  let c=0;
  for(let j=0;j<step&&y+j<h;j++)for(let i=0;i<step&&x+i<r;i++)c+=idx(b,(y+j)*w+x+i);
  s.push(c/step/step)
 }
 return Float32Array.from(s)
}
function classify(s,list){
 if(!s)return [-1,999];
 let best=-1,min=999;
 for(let a=0;a<list.length;a++){
  let t=list[a].s,dist=0;
  for(let i=0;i<s.length;i++){dist+=(s[i]-t[i])**2;if(dist>=min)break}
  if(dist<min){min=dist;best=a}
 }return [best,min]
}
module.exports={classify,pattern}
