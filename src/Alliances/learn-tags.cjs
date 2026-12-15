const {ids,read,tally,idx}=require('./group-tags.cjs'),fs=require('fs');
function split(t,thr=0){
 let out=[],l=-1;
 for(let i=7;i<=t.W-6;i++){
   if(i<t.W-6&&t.ink[i]>thr){if(l<0)l=i}
   else if(l>=0){out.push([l,i-1]);l=-1}
 }return out
}
function vec(t,l,r){
 let a=30,b=0;
 for(let y=0;y<30;y++)for(let x=l;x<=r;x++)if(idx(t.b,y*t.W+x)){a=Math.min(a,y);b=y;break}
 let w=r-l+1,h=b-a+1,s=new Float32Array(120);
 if(w<1||h<1)return null;
 for(let i=0;i<20;i++)for(let j=0;j<24;j++)
 s[(i>>1)+(j>>1)*10]+=.25*idx(t.b,(a+Math.floor((j+.5)*h/24))*t.W+l+Math.floor((i+.5)*w/20));
 return {s,w,h,a,l,r}
}
function score(u,v,lim=2000){
 let m=(u.w-v.w)**2*.56+(u.h-v.h)**2*.74+(u.a-v.a)**2*.39;
 if(m>lim)return m;
 const a=u.s,b=v.s;
 for(let i=0;i<120;i++){let d=a[i]-b[i];m+=d*d}
 return m
}
function pic(name,t,l,r){
 let v='';
 for(let y=0;y<30;y++)for(let x=l;x<=r;x++)v+=idx(t.b,y*t.W+x);
 return [name,r-l+1,30,v].join('\t')
}
module.exports={split,score,pic,vec};
