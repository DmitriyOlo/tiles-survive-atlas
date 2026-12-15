const {ids,read,tally,idx}=require('./group-tags.cjs'),{split,vec,pic,score}=require('./learn-tags.cjs'),fs=require('fs');
const A=['SROANMTELPFDIVUG','XCBKWHoZG1Yrasei','nux0hmJD783p2tkz','g4dQwcbyv5uaf69q','ialitsjljljEaihc','unuxvrFIyiwf npr1'.replace(' ','')].join('');
if(A.length!==96)throw Error(A);
const glyphs=require('./glyphs.json').slice(0,80).map((g,i)=>({...g,s:Float32Array.from(g.s),c:A[i]}));
const root=process.env.ATLAS_SURVEY || 'outputs/MapSurveyHD/HD-20261215-024625-a747/';
const fieldWidth=Number(process.env.ATLAS_NORMAL_WIDTH)||3654;
const ratio=Number(process.env.ATLAS_NORMAL_RATIO)||1;
function best(u){
 if(!u)return {err:200,c:'?',delta:0}
 let err=200,d=200,c='?',ii=-1;
 for(let a of glyphs){
  let cost=score(u,a,d);
  if(cost<err){if(c!==a.c)d=err;err=cost;c=a.c;ii=a.i}
  else if(cost<d&&c!==a.c)d=cost;
 }
 return {err,c,delta:d-err,ii}
}
function components(t){
 let w=t.W,q=t.b,n=w*30,seen=new Uint8Array(n),cc=[];
 for(let i=0;i<n;i++){
  if(i%w<7||i%w>=w-6||seen[i]||!idx(q,i))continue;
  let pts=[i];seen[i]=1;let l=i%w,r=l;
  for(let j=0;j<pts.length;j++){
   let k=pts[j];l=Math.min(l,k%w);r=Math.max(r,k%w);
   for(let p of [k-1,k+1,k-w,k+w])if(p>=0&&p<n&&!seen[p]&&p%w>=7&&p%w<w-6&&idx(q,p)){seen[p]=1;pts.push(p)}
  }
  if(pts.length>23)cc.push({l,r,pts});
 }
 if(cc.length!==3)return null;
 cc.sort((a,b)=>a.l-b.l);
 return cc.map(({l,r,pts})=>{
  let b=Buffer.alloc(q.length);
  for(let p of pts)b[p>>3]|=1<<(p%8);
  if(r-l<=7)for(let y=0;y<8;y++)for(let x=l;x<=r;x++){let k=y*w+x;if(idx(q,k))b[k>>3]|=1<<(k%8)}
  return best(vec({b,W:w},l,r))
 })
}
function recog(t){
 let seg=split(t);
 if(seg.length<3){
   let letters=components(t);
   if(letters&&letters.every(e=>e.err<14))return {name:letters.map(a=>a.c).join(''),err:Math.max(...letters.map(a=>a.err)),delta:Math.min(...letters.map(a=>a.delta)),letters}
 }
 if(seg.length!=3){
  for(let i=1;i<=3;i++){
   let alt=split(t,i);if(alt.length===3&&alt.every(s=>s[1]-s[0]>=2)){seg=alt;break}
  }
 }
 if(seg.length==2||seg.length==1){
  let opts=[[]];
  for(let [a,b] of seg){
   let alts=[[[a,b]]];
   if(b-a>=14)for(let k=a+3;k<=b-3;k++)if(t.ink[k]<=5||t.ink[k+1]<=5)alts.push([[a,k],[k+1,b]]);
   if(seg.length==1&&b-a>24){
    for(let i=a+4;i<b-8;i++)if(t.ink[i]<=4)for(let j=i+4;j<b-4;j++)if(t.ink[j]<=4)alts.push([[a,i],[i+1,j],[j+1,b]]);
   }
   opts=opts.flatMap(p=>alts.map(q=>p.concat(q)));
  }
  let m=36;
  for(let op of opts.filter(a=>a.length===3)){
   let s=op.map(([l,r])=>best(vec(t,l,r)).err).reduce((a,b)=>a+b);
   if(s<m){m=s;seg=op}
  }
 }
 if(seg.length>3||seg.length<2)return null;
 let letters=seg.map(([l,r])=>best(vec(t,l,r)));
 return {name:letters.map(a=>a.c).join(''),err:Math.max(...letters.map(a=>a.err)),delta:Math.min(...letters.map(a=>a.delta)),letters}
}
function pos(t,info){
 let a=info[t.n],s=+a[6]*ratio,u=(t.xx+t.l-fieldWidth/2)/s,v=(t.yy+t.y+11.5)/s-181,k=1/(1+v*.000167);
 let x=+a[4]+u*k,y=+a[5]+v*k;
 let cx=+a[4]+((t.xx+t.w*.5-fieldWidth/2)/s)*k;
 return {x,y,origY:t.y,cx,rad:Math.abs(cx)/1278+Math.abs(y)/904,time:a[1]};
}
function load(id){
 let info=Object.fromEntries(fs.readFileSync(root+'maps/'+id+'.csv','utf8').trim().split('\n').slice(1).map(l=>l.trim().split(';')).map(a=>[+a[0],a]));
 return read(id).filter(t=>t.l>=0&&t.top<12&&t.runs.length>=2&&t.sp>=1&&t.sum/t.W<16&&!(t.xx+t.l>fieldWidth-424&&t.yy+t.y<218)).map(t=>Object.assign(t,pos(t,info),recog(t)||{name:'?',err:99,delta:0}))
}
module.exports={load,recog,pos,A};
