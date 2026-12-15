'use strict';
const $=id=>document.getElementById(id);
const pi=Math.PI;
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function path(c,p,closed=true){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(closed)c.closePath()}
function poly(c,p,color){path(c,p);c.fillStyle=color;c.fill()}
function line(c,p,color,w=1){path(c,p,false);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
function disk(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,2*pi);c.fillStyle=color;c.fill()}
function grad(c,x,y,a,b,colors){let g=c.createLinearGradient(x,y,a,b);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function sheet(w,h){let el=document.createElement('canvas');el.width=w;el.height=h;return el}
function landscape(t){
 const c=$('scene').getContext('2d'),r=rng(913+12*t);
 const [sky,light,sun,high,snow,lowl,mid,near,dark]=[
 ['#2f8888','#f8ca83','#fff0ad','#749687','#f7d694','#477978','#295559','#143940','#0a252c'],
 ['#78596a','#ffad69','#ffe3a2','#ba7161','#ffbc82','#834c4a','#583d47','#372938','#241d2c'],
 ['#34618b','#f4bd97','#fff1c8','#6f88a0','#ecf1f0','#405e7b','#29455e','#173148','#0d2236']][t];
 c.fillStyle=grad(c,0,0,0,340,[sky,light,light]);c.fillRect(0,0,800,448);
 const sx=t===1?396:474,sy=t===0?153:138;
 let glow=c.createRadialGradient(sx,sy,5,sx,sy,224);glow.addColorStop(0,'#ffecb4aa');glow.addColorStop(1,'#ffbb7200');c.fillStyle=glow;c.fillRect(0,0,800,360);
 disk(c,sx,sy,45,sun);
 for(let i=0;i<32;i++){
   let x=r()*870-50,y=40+r()*138,l=38+r()*160;
   poly(c,[[x-l,y],[x-l*.2,y-r()*5],[x,y-3-r()*7],[x+22,y-2],[x+l,y+3],[x+33,y+2]],'#fff0d530');
 }
 function ridge(x,y,w,h,top,face,ice){
  let outline=[[x-w,y],[x-.58*w,y-h*.51],[x-.45*w,y-h*.55],[x-.16*w,y-h*.89],[x,y-h],[x+.11*w,y-h*.85],[x+.23*w,y-h*.77],[x+.31*w,y-h*.59],[x+.49*w,y-h*.49],[x+w,y]];
  poly(c,outline,top);
  poly(c,[[x-w,y],[x-.45*w,y-h*.55],[x-.16*w,y-h*.89],[x,y-h],[x-.08*w,y-h*.66],[x+.03*w,y-h*.52],[x-.14*w,y-h*.49],[x-.02*w,y-h*.43],[x-.17*w,y]],face);
  poly(c,[[x,y-h],[x+.23*w,y-.77*h],[x+.47*w,y-.4*h],[x+.16*w,y-.66*h],[x+.20*w,y-.5*h],[x+.04*w,y-.80*h],[x-.05*w,y-.64*h]],ice);
  poly(c,[[x,y-h],[x-.16*w,y-h*.89],[x-.39*w,y-.55*h],[x-.16*w,y-.78*h],[x-.21*w,y-.65*h]],ice+'88');
 }
 for(let i=0;i<8;i++)ridge(i*122,307,168,122+r()*67,high,high,snow);
 ridge(227,343,333,t===2?281:236,high,lowl,snow);ridge(54,320,192,185,lowl,mid,high);
 ridge(713,328,236,198,high,lowl,snow);
 let mist=grad(c,0,175,0,310,['#f6dcc100','#ffe1b36b']);c.fillStyle=mist;c.fillRect(0,175,800,140);
 function pines(x,y,h,col){
   c.fillStyle=col;c.fillRect(x-h*.016,y-h,h*.032,h);
   for(let j=0;j<7;j++){
    let yy=y-h+h*j*.108,b=h*(.048+j*.023);
    poly(c,[[x,yy],[x+b,yy+h*.21],[x+b*.48,yy+h*.19],[x+b,yy+h*.25],[x,yy+h*.22],[x-b*1.1,yy+h*.25],[x-b*.68,yy+h*.19],[x-b,yy+h*.21]],col);
   }
 }
 for(let i=0;i<3;i++){
   const col=[mid,near,dark][i],pts=[];
   for(let x=-5;x<810;x+=4){
    let y=255+i*67+27*Math.sin(x*.009+i*3-2)-Math.max(0,x-500)*.24+r()*6;
    pts.push([x,y]);if(r()<.65)pines(x,y+7,10+r()*(18+18*i),col);
   }poly(c,[...pts,[810,460],[-5,460]],col);
 }
 function tower(x,y,h){
   c.save();c.translate(x,y);c.scale(h/188,h/188);
   for(let i of [-1,1]){
    line(c,[[i*40,0],[i*26,-131]],dark,7);
    line(c,[[i*36,-8],[-i*32,-69],[i*27,-129]],dark,4);
   }
   c.fillStyle=dark;c.fillRect(-40,-140,80,11);c.fillRect(-29,-172,58,33);
   c.fillStyle=sun;for(let i=-2;i<=2;i++)c.fillRect(i*10-4,-168,7,13);
   poly(c,[[-43,-171],[0,-190],[43,-171]],dark);
   line(c,[[14,-177],[14,-226]],dark,3);poly(c,[[15,-224],[37,-219],[61,-221],[50,-212],[60,-203],[39,-201],[15,-207]],'#e36240');
   for(let x=-40;x<=40;x+=10)line(c,[[x,-137],[x,-151]],dark,1.9);
   line(c,[[-42,-151],[42,-151]],dark,2);c.restore();
 }
 if(t===1){
  for(let i=0;i<10;i++){
    let x=365+i*39,y=220-r()*90,w=26+r()*19;
    poly(c,[[x,337],[x,y+11],[x+7,y-4],[x+18,y+13],[x+w,y],[x+w,336]],near);
    for(let j=0;j<4;j++)for(let k=0;k<3;k++)if(r()>.3){c.fillStyle=r()<.2?'#f39b55':dark;c.fillRect(x+5+k*8,y+18+j*16,4,8)}
  }
  line(c,[[574,220],[586,92],[597,225]],dark,6);
  line(c,[[496,105],[696,105],[587,79],[496,105],[519,98]],dark,4);
  line(c,[[506,103],[506,171]],dark,2)
 }else{
   if(t===0)for(let i=0;i<14;i++){let x=160+i*26,y=199-r()*55;c.fillStyle=mid;c.fillRect(x,y,22,123);c.fillRect(x+6,y-9,11,11);c.fillStyle='#ffdf91';for(let j=0;j<3;j++)if(r()<.7)c.fillRect(x+3,y+6+j*15,12,3)}
   tower(618,291,174);
   c.beginPath();c.moveTo(615,151);c.quadraticCurveTo(715,206,813,141);c.strokeStyle=near;c.lineWidth=2;c.stroke();
 }
 for(let x of [18,61,721,768,798])pines(x,360,122+r()*137,dark);
 for(let j=0;j<6;j++){
  const x=309+r()*179,y=40+r()*62,l=4+r()*7;
  line(c,[[x-l,y-3],[x-3,y-2],[x,y+1],[x+4,y-3],[x+l,y-5]],near,2.4)
 }
 const pix=c.getImageData(0,0,800,448);for(let i=0;i<pix.data.length;i+=4){let a=(r()-.5)*12;for(let j=0;j<3;j++)pix.data[i+j]+=a}c.putImageData(pix,0,0);
}
// Each map tile is a schematic symbol. Sprites are painted locally from simple shapes.
const paint=[
 ['#3e967f','#62b399','#36796b','#164f4d','#22665b','#8ac19c','#a1d5bc'],
 ['#ad654c','#c17a56','#945644','#603735','#773e33','#e4ab74','#f3bd85'],
 ['#628bad','#8fb5ce','#486884','#233e5a','#325879','#b6d6ef','#d9e8f4']
];
function tile(t,seed,large){
 const el=sheet(252,224),c=el.getContext('2d'),r=rng(213101+seed*65437+t*135);
 c.translate(126,127);c.scale(1.2,1.2);
 const [base,bright,low,shadow,side,hi,top]=paint[t],v=[[0,-70],[100,0],[0,70],[-100,0]];
 poly(c,[[0,70],[-100,0],[-100,8],[0,79]],side);
 poly(c,[[0,70],[100,0],[100,8],[0,79]],shadow);
 c.save();path(c,v);c.clip();c.fillStyle=grad(c,-19,-64,23,58,[bright,base,low]);c.fillRect(-102,-74,204,150);
 c.fillStyle=r()<.5?'#07223711':'#fff2c311';c.fillRect(-102,-74,204,150);
 for(let i=0;i<64;i++){
  const x=r()*200-100,y=r()*140-70,l=r()*27+4;
  poly(c,[[x-l,y],[x+l*.27,y-10],[x+l,y-1],[x+3,y+9]],r()>.5?'#f6e5ae11':'#051e2e13');
 }
 for(let i=0;i<125;i++){let x=r()*200-100,y=r()*140-70;line(c,[[x,y],[x+2+r()*4,y+1.5]],i%2?'#ffebc84a':'#09293444',1.6)}
 if(t===0){
   line(c,[[-59,42],[-24,16],[42,-30]],'#ead9a056',6);line(c,[[56,41],[-41,-28]],'#ead9a04d',6)
 }
 c.restore();line(c,[[-99,0],[0,-69],[99,0]],'#fff3ce66',2);
 function rock(x,y,w,h){
  poly(c,[[x-w,y],[x-1,y-h],[x+w,y-2],[x,y+4]],low);
  poly(c,[[x-w,y],[x-1,y-h],[x+4,y-1]],hi);
 }
 function pine(x,y,h){
  poly(c,[[x-h*.17,y],[x+3,y+4],[x+h*.52,y-3],[x,y-7]],'#102c3991');
  for(let j=0;j<3;j++){
   let k=y-h*.28*j,w=h*(.28-j*.04);
   poly(c,[[x-w,k],[x,k-h*.51],[x+w,k],[x,k+3]],shadow);
   poly(c,[[x-w,k],[x,k-h*.51],[x,k]],j===2?hi:side);
  }
 }
 function block(x,y,w,h,broken){
  let d=w*.62;
  poly(c,[[x-w,y],[x,y+d],[x+w+h*.56,y-h*.23],[x,y-d]],'#12263266');
  poly(c,[[x-w,y],[x-w,y-h],[x,y-h+d],[x,y+d]],broken?side:hi);
  poly(c,[[x,y+d],[x,y-h+d],[x+w,y-h],[x+w,y]],shadow);
  poly(c,[[x-w,y-h],[x,y-h-d],[x+w,y-h],[x,y-h+d]],broken?hi:top);
  if(w>7)for(let i=7;i<h-1;i+=9){
    c.fillStyle=broken?'#2a2527':side;c.fillRect(x-w*.7,y-h+i+d*.32,w*.4,4);
    c.fillStyle=broken?'#241821':top;c.fillRect(x+w*.3,y-h+i+d*.32,w*.35,3.8);
  }
 }
 if(t===2){
  for(let i=0;i<17;i++){let x=r()*110-55;pine(x,r()*20,10+r()*21)}
  function peak(x,y,w,h){
   poly(c,[[x-w,y],[x,y-h],[x+w,y],[x,y+10]],side);
   poly(c,[[x-w,y],[x,y-h],[x+4,y-h*.57],[x-4,y-h*.27],[x+6,y+6]],hi);
   poly(c,[[x-w*.64,y-h*.37],[x,y-h],[x+w*.61,y-h*.4],[x+w*.29,y-h*.54],[x+2,y-h*.41],[x-4,y-h*.63]],'#effaff');
  }
  peak(-17,-2,49,60+r()*28);peak(25,12,40,52);peak(-13,26,34,41);
  pine(-46,24,28);pine(10,38,26);pine(39,26,28)
 }else if(t===0){
  for(let i=0;i<18;i++){
   const x=r()*124-62;pine(x,r()*24-19,12+r()*21);
  }
  block(-23,3,14,28,false);block(21,3,15,34,false);block(0,6,17,large?60:43+r()*14,false);
  block(5,24,13,16,false);
  if(large||seed%3===0){line(c,[[0,-46],[0,-83]],shadow,3);poly(c,[[1,-82],[23,-76],[1,-69]],'#ffe48b')}
  for(let i=0;i<8;i++)pine((30+r()*20)*(i%2?-1:1),r()*23+9,16+r()*24);
  pine(-19,40,24)
 }else{
  for(let i=0;i<14;i++){let x=r()*120-60;rock(x,(r()-.5)*(72-Math.abs(x)*.8),r()*13+5,6+r()*11)}
  function dead(x,y){line(c,[[x+2,y],[x,y-29],[x-6,y-40]],shadow,3.5);line(c,[[x,y-19],[x+8,y-25],[x+10,y-34]],shadow,3);line(c,[[x,y-11],[x-10,y-21]],shadow,2)}
  dead(-47,12);dead(42,19);
  block(13,-6,16,22+r()*12,true);block(-13,2,15,large?47:23+r()*20,true);
  block(10,14,13,13,true);
  for(let i=0;i<9;i++){let x=r()*70-35;block(x,r()*14+18,3+r()*6,3+r()*7,true)}
  line(c,[[-8,14],[-21,32],[-15,38],[-25,49]],shadow,2)
 }
 return el;
}
