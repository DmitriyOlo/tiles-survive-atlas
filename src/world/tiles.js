// The seven levels use a common isometric grid. Each file has transparent gaps.
const rasterW=1278, rasterH=904, tileSize=1024, surveyLevels=meta.tiles.map(ids=>new Set(ids));
const loaded=new Map(), failures=new Set(), requests=new Map();
const available=(z,x,y)=>x>=0&&y>=0&&x<128&&surveyLevels[z].has(x+128*y);
const fileAt=(z,x,y)=>'mosaic/'+z+'/'+x+'_'+y+'.webp';
const realView=()=>mode===4||mode===0&&step()>=80;
const detailSize=()=>Math.min(490,Math.max(145,Math.min(w*.405,h*.50/ratio)));
const maxZoom=()=>Math.max(12,(mode===0||mode===4?rasterW*2.7:Math.max(140,12*fit))/fit);
const percentage=id=>meta.coverage[id].toLocaleString('ru-RU',{minimumFractionDigits:1})+'%';
const modeButtons=Array.from(document.querySelectorAll('button[data-mode]'));
let currentPanel=-1,fillPattern,cacheSize=56,showOverlay=true;
$('overlay').onclick=()=>{
 showOverlay=!showOverlay;
 const btn=$('overlay');
 btn.setAttribute('aria-pressed',showOverlay);
 btn.title=showOverlay?'Скрыть линии, номера и мини-карту':'Показать линии, номера и мини-карту';
 btn.innerHTML=icon(showOverlay?'eye':'hide');
 hideTip()
};
function panel(active){
 let key=active?4:mode;
 if(key!==currentPanel){
  currentPanel=key;
  for(let button of modeButtons)button.setAttribute('aria-pressed',+button.dataset.mode===key);
  $('coverage').hidden=!active;view.classList.toggle('real',active);
 }
 if(active){
  const el=$('percent');
  const label=failures.size?'Не все снимки открылись':zoom<1.38?'Вся карта · '+percentage(0):'№ '+selected.id+' · снято '+percentage(selected.id);
  if(el.textContent!==label)el.textContent=label;
 }
}
function fetchTile(key){
 const img=new Image();
 requests.set(key,img);img.decoding='async';
 img.onload=()=>{
   requests.delete(key);
   if(img.naturalWidth===tileSize&&img.naturalHeight===tileSize)loaded.set(key,img);
   else failures.add(key);
   while(loaded.size>cacheSize)loaded.delete(loaded.keys().next().value);
   invalidate()
 };
 img.onerror=()=>{
   if(!failures.size)toast('Не удалось открыть часть карты. Проверь папку mosaic рядом с атласом.');
   requests.delete(key);failures.add(key);invalidate()
 };
 img.src=key
}
function getTile(k){
 let v=loaded.get(k);
 if(v){loaded.delete(k);loaded.set(k,v)}
 return v
}
function mosaicLayer(c,visible,outline){
 if(!fillPattern){
  let stripe=sheet(14,14),ctx=stripe.getContext('2d');
  ctx.fillStyle='#203b49';ctx.fillRect(0,0,14,14);
  for(let j of [-14,0,14])line(ctx,[[j,14],[14+j,0]],'#2f4b58',1.25);
  fillPattern=c.createPattern(stripe,'repeat')
 }
 const a=step(),b=a*ratio;
 c.save();
 if(enabled.every(Boolean))path(c,outline);
 else{
   c.beginPath();
   for(const [,x,y,on] of visible)if(on){
    c.moveTo(x,y-b);c.lineTo(x+a,y);c.lineTo(x,y+b);c.lineTo(x-a,y);c.closePath()
   }
 }
 c.clip();
 c.fillStyle=fillPattern;c.fillRect(0,0,w,h);
 // Pixel-aligned tile edges avoid hairlines at fractional zoom and high DPI.
 const scale=a*dpr/rasterW;
 const z=clamp(Math.floor(Math.log2(1/scale)+.30),0,6);
 const stride=tileSize*2**z*scale,ox=(w/2-(cx+61)*a)*dpr,oy=(h/2-(cy+28)*b)*dpr;
 const x0=Math.max(0,Math.floor(-ox/stride)),y0=Math.max(0,Math.floor(-oy/stride));
 const x1=Math.ceil((w*dpr-ox)/stride),y1=Math.ceil((h*dpr-oy)/stride);
 cacheSize=Math.max(56,Math.max(0,x1-x0)*Math.max(0,y1-y0)+14);
 c.setTransform(1,0,0,1,0,0);
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
 let queue=[];
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  if(!available(z,x,y))continue;
  const dx=Math.round(ox+stride*x),dy=Math.round(oy+stride*y);
  const dw=Math.round(ox+stride*(x+1))-dx,dh=Math.round(oy+stride*(y+1))-dy;
  const name=fileAt(z,x,y);
  let img=getTile(name),m=1;
  if(!img){
   if(!requests.has(name)&&!failures.has(name))queue.push([Math.hypot(dx+dw/2-w*dpr/2,dy+dh/2-h*dpr/2),name]);
   for(let j=z+1;j<=6&&!img;j++){
    m*=2;img=getTile(fileAt(j,Math.floor(x/m),Math.floor(y/m)))
   }
  }
  if(img){
   let size=tileSize/m;
   c.drawImage(img,(x%m)*size,(y%m)*size,size,size,dx,dy,dw,dh)
  }
 }
 c.restore();
 if(z<6)for(let k of surveyLevels[6]){
   const file=fileAt(6,k%128,k>>7);
   if(!loaded.has(file)&&!requests.has(file)&&!failures.has(file))fetchTile(file)
 }
 queue.sort((a,b)=>a[0]-b[0]);
 for(let [,key] of queue){if(requests.size>=7)break;fetchTile(key)}
}
function openNative(){
 if(!enabled[selected.t])toggleType(selected.t);
 if(!realView())changeMode(4,true);
 if(mobile.matches)fold(false);
 go(selected.x,selected.y,rasterW/(fit*dpr))
}
$('native').onclick=openNative;
