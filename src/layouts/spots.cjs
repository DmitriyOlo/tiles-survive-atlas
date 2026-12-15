const root='outputs/MapSurveyHD/HD-20261215-024625-a747/',fs=require('fs'),{defs,out}=require('./map-types.json');
const read=f=>fs.readFileSync(root+f,'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(';'));
const all=[];
for(let i=0;i<1117;i++){
 let id=i+1;if(out[i]===5)continue;
 let a=read('maps/'+id+'.csv'),spots=[],n=0;
 for(let f of a){
  let key='labels/'+id+'/'+f[0].padStart(3,'0')+'.csv';
  if(!fs.existsSync(root+key))continue;
  for(let t of read(key)){
    let [r,x,y,w,h,top]=t.map(Number);
    if(w<160||t[7]==='1')continue;
    let v=(y+42)/ +f[6]-181,u=(x+w/2-1827)/ +f[6],k=1/(1+v*.000167);
    let X=+f[4]+k*u,Y=+f[5]+k*v;
    if(Math.abs(X)/1278+Math.abs(Y)/904>.965||Math.hypot(X,Y)<65)continue;
    let q=spots.find(a=>Math.abs(X-a.x)<10&&Math.abs(Y-a.y)<7);
    if(!q){q={x:X,y:Y,red:0,grey:0,n:0,w,frame:+f[0],r};spots.push(q)}
    q[t[6]]++;q.n++
  }
 }
 all.push({id,k:out[i],spots});
}
fs.writeFileSync('work/spots.json',JSON.stringify(all));console.log(all.length);
