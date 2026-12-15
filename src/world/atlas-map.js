const records=/*DATA*/,meta=/*META*/;
const icon=n=>'<svg class="icon" aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const keys=['NW','NE','SW','SE'],dir=[[ -1,-1],[1,-1],[-1,1],[1,1]],angles=[-90,0,180,90];
const statusNames=['С губернатором','Руины','Без отметки'],borderNames=['Переход проверен','Соседство по координатам','При проверке перехода не было','Край не проверен'];
const byId=new Map(),cell=new Map(),coords=(x,y)=>x+','+y;
const regions=records.map(([id,x,y,t,nw,ne,sw,se,pic,proof])=>{
 const s={id,x,y,t,layout:meta.layouts.out[id-1],checks:[nw,ne,sw,se],pic,proof};byId.set(id,s);cell.set(coords(x,y),s);return s
});
const drawOrder=[...regions].sort((a,b)=>a.y-b.y||a.x-b.x);
let layoutOnly=-1;
const types=meta.layouts.defs;
const showState=s=>mode===5?(layoutOnly<0||s.layout===layoutOnly):enabled[s.t];
const edgeSegments=[[],[],[],[]];
for(let s of regions){
 s.neighbors=dir.map(([dx,dy],i)=>{
  let n=cell.get(coords(s.x+dx,s.y+dy)),k=s.checks[i];
  if(!n||n.id>s.id)edgeSegments[k].push([[s.x+dx,s.y],[s.x,s.y+dy]]);
  return n
 })
}
const view=$('viewport'),map=$('map'),ct=map.getContext('2d',{alpha:false}),mini=$('mini'),mc=mini.getContext('2d');
const enabled=[true,true,true],sprites=paint.map((p,t)=>Array.from({length:12},(_,i)=>tile(t,i,false)));
const tiny=sprites.map(variants=>variants.map(art=>{
 const out=sheet(54,48),g=out.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(art,0,0,54,48);return out
}));
const color=['#6ed3a8','#e29770','#aacff3'],flat=['#297664','#894d3b','#406d94'],deep=['#235c54','#613e38','#355167'];
const num=n=>n.toLocaleString('ru-RU'),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:720px)');
let fav=new Set();try{fav=new Set(JSON.parse(localStorage.getItem('ts-atlas-favorites')||'[]').filter(n=>byId.has(n)))}catch{}
const first=byId.get(+location.hash.slice(1));
let selected=first||byId.get(1117)||regions.at(-1),hover=null,mode=0,zoom=first?3.5:1,cx=first?first.x:-28,cy=first?first.y:5.5;
let w,h,dpr,fit,ratio=904/1278,sea,raf=0,flight=0,until=regions.length,playing=0;
const worldCenter=[-28,5.5];
const step=()=>fit*zoom;
const point=([x,y])=>[w/2+(x-cx)*step(),h/2+(y-cy)*step()*ratio];
function local(x,y){return [cx+(x-w/2)/step(),cy+(y-h/2)/step()/ratio]}
function hit(x,y){
 const [a,b]=local(x,y),u=Math.round((a+b)/2),v=Math.round((b-a)/2);
 const s=cell.get(coords(u-v,u+v));return s&&showState(s)&&(mode!==3||s.id<=until)?s:null;
}
function makeSea(){
 const el=sheet(Math.round(w*dpr),Math.round(h*dpr)),c=el.getContext('2d'),r=rng(3071);
 c.scale(dpr,dpr);
 const g=c.createRadialGradient(w/2,h*.46,0,w/2,h*.5,Math.hypot(w,h)*.55);
 g.addColorStop(0,'#1c5161');g.addColorStop(.64,'#122f40');g.addColorStop(1,'#0b1c2a');
 c.fillStyle=g;c.fillRect(0,0,w,h);
 // Fine bathymetric contours, with a quiet chart grid above them.
 for(let k=0;k<8;k++){
  const x=[-.06,.34,1.1,.92,.07,.63,1.08,-.095][k]*w,y=[.45,-.08,.12,.87,1.1,1.08,.56,.05][k]*h;
  let a=r()*4,b=r()*5;
  for(let j=0;j<20;j++){
   let p=[];
   for(let i=0;i<=200;i++){
    let t=i*pi/100,dist=(.5+j*.056)*(.9+.12*Math.sin(3*t+a)+.08*Math.sin(7*t+b)+.05*Math.cos(11*t+a)+.025*Math.cos(19*t+b))+.045*Math.sin(j*.5+t*4);
    p.push([x+Math.cos(t)*dist*w*.17,y+Math.sin(t)*dist*h*.185]);
   }
   line(c,p,j%4?'#8ebcd00d':'#8ebcd01b',.85)
  }
 }
 for(let i=0;i<w*h/54;i++){
  const x=r()*w,y=r()*h;c.fillStyle=r()<.5?'#b4cde115':'#0213222b';c.fillRect(x,y,1+r()*1.1,1)
 }
 for(let j=0;j<2;j++){
  c.beginPath();for(let x=0;x<(j?h:w);x+=64){c.moveTo(j?0:x,j?x:0);c.lineTo(j?w:x,j?x:h)}
  c.lineWidth=.6;c.strokeStyle='#84b1c418';c.stroke()
 }
 c.lineWidth=1;c.strokeStyle='#94bdce34';c.beginPath();
 for(let x=64;x<w;x+=128)for(let y=64;y<h;y+=128){c.moveTo(x-3,y);c.lineTo(x+3,y);c.moveTo(x,y-3);c.lineTo(x,y+3)}
 c.stroke();return el
}
function constrain(){
 const limit=(v,m,r)=>clamp(v,m-r,m+r);
 const k=Math.min(1,(zoom-1)*1.5);
 cx=limit(cx,-28,33*k);cy=limit(cy,5.5,33.5*k);
}
function size(){
 const rect=map.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);dpr=Math.min(devicePixelRatio||1,2.4);
 map.width=Math.round(w*dpr);map.height=Math.round(h*dpr);
 const gutter=w<570?30:92;
 // Leave the northern tip and its label clear of the layer controls.
 const above=w<760?210:w<1380||mode===3?168:98;
 const room=Math.max(80,h-above);
 fit=Math.max(1,Math.min((w-gutter)/66,room/(67*ratio)));
 sea=makeSea();constrain();invalidate()
}
const observe=new ResizeObserver(size);observe.observe(view);
function invalidate(){if(!raf)raf=requestAnimationFrame(draw)}
function diamond(c,x,y,u,v){path(c,[[x,y-v],[x+u,y],[x,y+v],[x-u,y]])}
function marker(c,s,isFav=false,inline=false){
 let [x,y]=point([s.x,s.y]),a=step(),b=a*ratio;
 if(x<-a||x>w+a||y<-b||y>h+b)return;
 if(isFav){disk(c,x,y-b*.51,Math.min(5,a*.20),'#493528');disk(c,x,y-b*.51,Math.min(3,a*.14),'#ffcb6b');return}
 c.save();c.lineJoin='round';
 diamond(c,x,y,a,b);
 c.strokeStyle='#19140b';c.lineWidth=5;c.stroke();c.shadowColor='#ffad25';c.shadowBlur=14;
 c.strokeStyle='#ffd165';c.lineWidth=2.8;c.stroke();
 if(realView()&&a>=25){c.restore();return}
 c.fillStyle=inline&&mode!==0?'#ffcd70':'#ffbd392e';c.fill();
 c.shadowBlur=0;
 if(inline){
  if(mode!==0){
   c.font='700 '+clamp(a*.49,7,21)+'px "Segoe UI", Arial';
   c.fillStyle='#382713';c.textAlign='center';c.textBaseline='middle';c.fillText(s.id,x,y+.35,a*1.52)
  }else if(b>24){
   disk(c,x,y-b*.66,4.4,'#ffd165');disk(c,x,y-b*.66,2,'#543422')
  }
  c.restore();return
 }
 let str=String(s.id);
 c.font='700 14px "Segoe UI",Arial';
 let bw=Math.ceil(c.measureText(str).width)+33,bh=29;
 let up=y-b>46,dy=up?-1:1,xx=clamp(x,bw/2+6,w-bw/2-6),yy=y+dy*(b+26);
 if(b>75&&mode!==0)yy=y+dy*(b*.68);
 if(yy<16||yy>h-16||x<0||x>w||y<0||y>h){c.restore();return}
 c.shadowColor='#03121c88';c.shadowBlur=9;c.shadowOffsetY=3;
 c.beginPath();c.roundRect(xx-bw/2,yy-bh/2,bw,bh,7);c.fillStyle='#ffd078';c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
 poly(c,[[xx-6,yy-dy*13],[xx+6,yy-dy*13],[xx,yy-dy*21]],'#ffd078');
 const px=xx-bw/2+14;
 disk(c,px,yy-1,5.5,'#382c1e');poly(c,[[px-5,yy+1],[px+5,yy+1],[px,yy+8]],'#382c1e');disk(c,px,yy-1,2.2,'#ffd078');
 c.fillStyle='#302315';c.textAlign='center';c.textBaseline='middle';c.fillText(str,xx+9,yy+.4);
 c.restore();
}
function landmark(c,s,dx,dy){
 if(!s||!enabled[s.t]||s===selected||fav.has(s.id))return;
 let [x,y]=point([s.x,s.y]),a=step();
 x+=dx*a*.64;y+=dy*a*.42;
 const tx=x+dx*18,ty=y+dy*15;
 if(tx<40||tx>w-40||ty<22||ty>h-22)return;
 line(c,[[x,y],[tx,ty],[tx+dx*5,ty]],'#b2c5ca9e',1);
 disk(c,x,y,2,'#e1d3ac');
 c.textAlign=dx<0?'right':'left';c.textBaseline='middle';
 c.font='600 12px "Segoe UI", Arial';c.fillStyle='#c8d8df';c.fillText(s.id,tx+dx*9,ty)
}
function draw(){
 raf=0;if(!sea)return;
 const c=ct,a=step(),b=a*ratio,real=realView(),labels=real?a>=25&&a<710:mode===1||(mode===2||mode===5)&&a>=17||(mode===0||mode===3)&&zoom>=1.32&&a>=27;
 panel(real);
 c.setTransform(1,0,0,1,0,0);c.drawImage(sea,0,0);c.setTransform(dpr,0,0,dpr,0,0);
 const outline=meta.outline.map(point);
 c.lineJoin='round';path(c,outline);
 c.fillStyle='#0a2931';c.shadowBlur=24;c.shadowOffsetY=9;c.shadowColor='#030f19cc';c.fill();
 c.shadowBlur=0;c.shadowOffsetY=0;
 for(let [d,col] of [[2.6,'#498c9b23'],[1.65,'#498b9b52'],[.85,'#42a3a879'],[.48,'#70c6bd83']]){
  c.lineWidth=clamp(a,13,35)*d;c.strokeStyle=col;c.stroke()
 }
 c.save();c.translate(0,clamp(.23*b,3,14));path(c,outline);c.fillStyle='#061d27';c.fill();c.restore();
 path(c,outline);c.fillStyle='#19323c';c.fill();c.strokeStyle='#102029';c.lineWidth=2;c.stroke();
 let visible=[];
 for(let s of drawOrder){
  const [x,y]=point([s.x,s.y]);if(x<-a-2||x>w+a+2||y<-b*1.6||y>h+1.6*b)continue;
  const on=showState(s)&&(mode!==3||s.id<=until);
  visible.push([s,x,y,on]);
  if(real)continue;
  if(!on||mode!==0){
   diamond(c,x,y,a+.35,b+.25);c.fillStyle=!on?'#1a3540':mode===5?types[s.layout][1]:mode===3?['#235a53','#583930','#334f68'][s.t]:mode===2?deep[s.t]:flat[s.t];c.fill();
  }else{
   const sprite=(a*dpr<25?tiny:sprites)[s.t][s.id%12];
   c.drawImage(sprite,x-a*1.05,y-127*a/120,2.1*a,224*a/120)
  }
 }
 if(real)mosaicLayer(c,visible,outline);
 if(!real||showOverlay){
 if(mode!==2){
  c.strokeStyle=mode===1?'#152631bf':'#101e29a8';c.lineWidth=clamp(a*.049,.65,2.2);
  c.beginPath();
  for(let [,x,y] of visible){c.moveTo(x-a,y);c.lineTo(x,y+b);c.lineTo(x+a,y)}
  c.stroke();
  path(c,outline);c.lineWidth=clamp(a*.057,1,2.8);c.strokeStyle='#eed395';c.setLineDash([5,3]);c.stroke();c.setLineDash([]);
 }else{
  let cw=clamp(a*.053,1,2.7);
  for(let k of [1,0,3,2]){
   c.lineWidth=k>1?cw+1:cw;c.strokeStyle=['#92ebdb','#e8e2c5','#ffbf62','#fd8f71'][k];
   c.setLineDash(k%2?[3.5*cw,2.7*cw]:[]);c.beginPath();
   for(let [p,q] of edgeSegments[k]){const u=point(p),v=point(q);
     if(u[0]<-a||u[0]>w+a||u[1]<-b||u[1]>h+b)continue;c.moveTo(...u);c.lineTo(...v)
   }c.stroke()
  }
  c.setLineDash([])
 }
 if(mode===3){
  const p=regions.slice(0,until).map(s=>point([s.x,s.y]));
  const width=clamp(a*.14,1.3,4);
  line(c,p,'#1d2831c0',width*2.35);
  line(c,p,'#ffd588',width);
  disk(c,...p[0],4,'#fdf8c4');disk(c,...p.at(-1),7,'#162333');disk(c,...p.at(-1),4.6,'#ffe182')
 }
 if(hover&&hover!==selected){
  const [x,y]=point([hover.x,hover.y]);diamond(c,x,y,a,b);
  if(!real){c.fillStyle='#f0f8ff44';c.fill()}c.strokeStyle='#fbfcf8';c.lineWidth=2;c.stroke()
 }
 if(labels){
  c.textAlign='center';c.textBaseline='middle';let font=real||mode===0||mode===3?clamp(a*.29,9.5,17):clamp(a*.48,7.5,21);
  c.font='600 '+font+'px "Segoe UI", Arial';
  for(let [s,x,y,on] of visible){
   if(!on)continue;
   if(real||mode===0||mode===3){
    const rw=Math.min((String(s.id).length*.30+.4)*font,a*.79);
    if(real&&a>93){x+=a*.30;y-=b*.39}
    else if(mode===0&&!real)y+=b*.445;
    c.beginPath();c.roundRect(x-rw,y-font*.66,rw*2,font*1.37,Math.min(6,font*.38));
    c.fillStyle=(real||mode===0)&&s===selected?'#ffd165':'#0b1c26df';c.fill()
   }
   c.fillStyle=mode===5&&s.layout!==5?'#0c2030':(real||mode===0)&&s===selected?'#1d1b19':'#fff9eb';c.fillText(s.id,x,y+.35,mode===0?a*1.23:a*1.48);
  }
 }
 if(mode===0&&zoom<=1.05&&w>630){
  landmark(c,byId.get(1090),1,-1);landmark(c,byId.get(1057),-1,-1);landmark(c,byId.get(1025),-1,1);landmark(c,byId.get(993),1,1);
 }
 if(mode!==3)for(let id of fav){let s=byId.get(id);if(s!==selected&&showState(s))marker(c,s,true)}
 if(mode===3&&!labels&&enabled[until===1?regions[0].t:regions[until-1].t])marker(c,regions[until-1]);
 else if(showState(selected)&&(mode!==3||selected.id<=until))marker(c,selected,false,labels);
 }
 view.classList.toggle('zoomed',zoom>1.3);
 $('scale').textContent=real?Math.max(1,Math.round(a*dpr/rasterW*100))+'%':Math.round(zoom*100)+'%';
 $('scale').title=real?'Масштаб относительно исходных снимков':'Масштаб относительно всей карты';
 $('minus').disabled=zoom<=1.001;$('plus').disabled=zoom>=maxZoom()-.001;
 mini.hidden=zoom<1.38||h<336||real&&!showOverlay;$('hint').hidden=!mini.hidden||zoom>1.1;
 if(!mini.hidden){
  mc.clearRect(0,0,304,214);
  mc.save();mc.translate(152,107);mc.scale(4.1,2.82);mc.translate(28,-5.5);
  for(let s of regions){
   diamond(mc,s.x,s.y,1.1,1.1);mc.fillStyle=showState(s)?mode===5?types[s.layout][1]:color[s.t]:'#344851';mc.fill()
  }
  mc.restore();mc.lineWidth=2.7;mc.strokeStyle='#fff';
  const sw=clamp(4.1*w/a,6,302),sh=clamp(2.82*h/b,5,212);
  mc.strokeRect(152+(cx+28)*4.1-sw/2,107+(cy-5.5)*2.82-sh/2,sw,sh);
  disk(mc,152+(selected.x+28)*4.1,107+(selected.y-5.5)*2.82,5,'#ffda78')
 }
}
