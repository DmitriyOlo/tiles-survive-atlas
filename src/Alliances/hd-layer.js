let showHD=true,needed=[],busy=new Map(),hdCache=new Map(),bad=new Set();
function scheduleHD(){
 if(app.page!=='world')return;
 while(needed.length&&busy.size<4){
  const key=needed.shift();if(hdCache.has(key)||bad.has(key)||busy.has(key))continue;
  const level=key.split('/')[0];
  if(level==='maps'&&[...busy.keys()].some(k=>k.startsWith('maps/')))continue;
  let img=new Image();img.decoding='async';busy.set(key,img);
  img.onload=()=>{
   busy.delete(key);
   if(app.page!=='world'&&level!=='mini')return;
   hdCache.set(key,img);
   let count=level==='maps'?1:level==='mid'?7:115;
   const keys=[...hdCache.keys()].filter(k=>k.startsWith(level+'/'));
   while(keys.length>count)hdCache.delete(keys.shift());
   invalidate();scheduleHD()
  };
  img.onerror=()=>{busy.delete(key);bad.add(key);invalidate();scheduleHD()};
  img.src=app.db.src+key;
 }
}
function hdLayer(c,visible){
 if(!showHD||step()<36||app.page!=='world'){needed=[];return}
 const a=step(),b=a*ratio;
 let layer=visible.filter(([s,x,y,on])=>on&&app.statesById.get(s.id)?.s===1&&Math.max(0,Math.abs(x-w/2)-w/2)/a+Math.max(0,Math.abs(y-h/2)-h/2)/b<1.005);
 const dist=([s,x,y])=>Math.abs(x-w/2)/a+Math.abs(y-h/2)/b;
 layer.sort((u,v)=>dist(u)-dist(v));needed=[];
 for(let [i,row] of layer.entries()){
   const [s,x,y]=row;let image;
   let options=['mini'];
   if(a*dpr>225&&i<7)options.unshift('mid');
   if(a*dpr>1080&&i===0)options.unshift('maps');
   for(let f of options){
     let key=f+'/'+s.id+'.jpg';
     if(hdCache.has(key)){image=hdCache.get(key);break}
     if(!busy.has(key)&&!bad.has(key))needed.push(key)
   }
   if(!image)continue;
   c.save();diamond(c,x,y,a,b);c.clip();c.drawImage(image,x-a,y-b,2*a,2*b);c.restore();
 }
 scheduleHD()
}
$('hdLayer').onclick=()=>{
 showHD=!showHD;
 $('hdLayer').textContent=showHD?'HD включён':'Только обзор';
 $('hdLayer').setAttribute('aria-pressed',String(showHD));
 invalidate()
};
function showInfo(){
 const rec=app.statesById.get(selected.id),live=rec.s===1;
 $('stateDetail').textContent=live?rec.kind+' · меток с тегом '+rec.a.length:'Руины · доступен обзорный снимок';
 $('allies').hidden=$('allShots').hidden=$('typical').hidden=!live;
}
