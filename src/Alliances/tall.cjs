const {split,vec}=require('./learn-tags.cjs'),{idx}=require('./group-tags.cjs');
function rect(t,i){
 let b=Buffer.from(t.px,'base64'),W=t.W,ink=Array.from({length:W},(_,x)=>Array.from({length:30},(_,y)=>idx(b,y*W+x)).reduce((a,c)=>a+c));
 let s=split({ink,W});if(s.length!==3)return;
 let v=vec({b,W},...s[i]);if(v.w>5||v.w<3||v.h<16||v.h>21)return;
 let y=0,z=0;
 for(let j=0;j<30;j++){let full=idx(b,j*W+2)&&idx(b,j*W+W-2);if(full){y+=j;z++}}
 return [v.h,v.a,v.a-(y/z-11.5),v.h*1.0-(v.a-y/z+10.5)*.5]
}
function normal(sets){
 let hist={};
 for(let g of sets){
  if(!/[Il]/.test(g.tag))continue;
  const key=g.id+' '+g.tag.replace(/l/g,'I');
  if(!hist[key])hist[key]={id:g.id,k:key.split(' ')[1],rows:[],scores:[[],[],[]]};
  let a=hist[key];a.rows.push(g);
  for(let t of g.arr)for(let i=0;i<3;i++)if(/[Il]/.test(t.tag[i])){
    let s=rect(t,i);if(s)a.scores[i].push(s)
  }
 }
 for(let a of Object.values(hist)){
  a.means=a.scores.map(s=>s.length?s.reduce((q,z)=>q+z[3],0)/s.length:0);
  let name=Array.from(a.k);
  for(let i=0;i<3;i++)if(name[i]==='I'&&a.means[i]>18.75)name[i]='l';
  a.name=name.join('');
 }
 return hist
}
module.exports=normal;
