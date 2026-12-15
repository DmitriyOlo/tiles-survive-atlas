const fs=require('fs'),vm=require('vm'),ok=require('assert').strict;
const out='outputs/',work='work/';
const read=p=>fs.readFileSync(p,'utf8');
let s=read(out+'index.html');
const text=(a,b)=>{if(!s.includes(a))throw Error('Missing '+a);s=s.replaceAll(a,()=>b)};
const cut=(a,b,newText)=>{let i=s.indexOf(a),j=s.indexOf(b,i+1);ok(i>=0&&j>i,a+' '+b);s=s.slice(0,i)+newText+s.slice(j)};
const records=[...s.matchAll(/<script [^>]*type="application\/json"[^>]*>(.+?)<\/script>/g)].map(t=>t[1]),[db,plans,reviews]=records.map(t=>JSON.parse(t));
const dir=db.src;
const live=db.data.filter(t=>t.s===1);ok.equal(live.length,448);
const wrap=p=>JSON.stringify(p).replaceAll('<','\\u003c');
for(let [n,r] of reviews.entries())r[11]=n;
text(records[2],wrap(reviews));
text(dir,'');
s=s.replace(/"Survey-[^"]+?\.png"/g,'""');
text('<title>Tiles Survive · Атлас штатов</title>','<title>Tiles Survive · Атлас 15.12.2026</title>');
text('TILES SURVIVE</small>','TILES SURVIVE · 15.12</small>');
text('<h3>Съёмка 15 декабря 2026 года</h3>','<h3>Автономная версия · 15 декабря 2026</h3>');
text('<a href="Макеты-карт.zip" download>Все макеты <small>ZIP · 13 МБ</small></a>','<a href="#layouts" id="getModel">Выбрать макет <small>SVG · PNG</small></a>');
text('const views={};',read(work+'portable-ui.js')+'\nconst views={};');
text('route(true);',`el('getModel').onclick=e=>{e.preventDefault();app.go('layouts',app.id)};
route(true);`);
text('img.src=key\n','img.src=embedded(key)\n');
text('Math.log2(1/scale)+.30),0,6)','Math.log2(1/scale)+.30),3,6)');
text('img.src=app.db.src+key;','img.src=packedPhoto(key);');
text("if(a*dpr>1080&&i===0)options.unshift('maps');","if(a*dpr>1080&&i===0)options=['mid','mini'];");
text("if(a*dpr>225&&i<7)","if(a*dpr>225&&i<4)");
text("level==='mid'?7:115","level==='mid'?4:115");
text('5036*2.25','1600*2.25');
text('selected.layout!==5?5036:rasterW','selected.layout!==5?1600:rasterW/8');
text('HD включён','Панорамы');text('HD-панорамы поверх старой мозаики','Панорамы 3200 пикселей поверх обзорной карты');
text("selected.id+' · HD'","selected.id+' · 3200 px'");
text('«Исходник» открывает отдельный кадр.','«Панорама» открывает снимок живого штата шириной 3200 пикселей.');
text('масштабе исходных кадров','масштабе встроенных снимков');
text('Исходник</button>','Панорама</button>');
text('Руины · доступен обзорный снимок','Руины · только общий обзор');
cut("$('photo').onclick=()=>{","$('help').onclick=",`$('photo').onclick=()=>{if(selected.layout!==5)app.photo('maps/'+selected.id+'.jpg','Панорама')};\n`);
text("$('allies').hidden=$('allShots').hidden=$('typical').hidden=!live;","$('allies').hidden=$('typical').hidden=!live;$('photo').disabled=!live;");
text('<button id="allShots" data-frames>Кадры</button>','');
text('<button class="chip" data-frames>Кадры</button>','');
cut('<dialog id="frames">','<dialog id="photoDialog">','');
cut('  frames(){','  photo(path,title){','');
text("if(target.hasAttribute('data-frames')){e.preventDefault();app.frames();return}","if(target.hasAttribute('download')){downloadPacked(e,target.getAttribute('href'));return}");
text("for(let d of [el('photoDialog'),el('frames')])","for(let d of [el('photoDialog')])");
text('Для 448 живых штатов есть HD-панорамы.','В этот файл встроены 448 панорам по 3200 пикселей в ширину, 12 макетов, 47 135 записей о захватах и 892 фрагмента подписей для сверки. Полные исходные кадры не включены.');
text('<a download href="world.json" class="link">\'+icon(\'download\')+\'Карта JSON</a>','');
text("el('downloadImage').href=path;c.classList.remove('full');c.src=path;",`const fromCanvas=path.startsWith('data:');const uri=fromCanvas?path:packedPhoto(path);
    el('downloadImage').download='TilesSurvive-'+app.id+(fromCanvas?'-label.png':'.webp');
    el('downloadImage').href=uri;c.classList.remove('full');c.src=uri;`);
text("img.src=file(active,'maps')","img.src=packedPhoto(file(active,'maps'))");
text("im.src=file(s,'mid');","im.src=packedPhoto(file(s,'mid'));");
text("if(w>1780&&!full&&!loading&&!failed)","if(!thumb&&failed&&!full&&!loading)");
text("if(focus){center=[o[8]+90,o[9]];zoom=8;queue()}","if(focus){center=[o[8]+90,o[9]];zoom=8;queue()}");
cut(" let path=src+'raw/'+active.id", " for(let el of $('results').children)",` const proof=proofKeys.get([active.id,o[5],o[6],o[7]].join(':'));
 $('raw').hidden=true;cut.width=1;cut.height=1;
 const im=new Image();
 im.onload=()=>{
  if(cur!==token)return;
  if(proof!==undefined){
    const sw=Math.min(512,Math.max(300,o[11]+12));cut.width=sw;cut.height=88;showEvidence(cc,proof,im,sw,88);
  }else{
    let rx=im.width/MW,ry=im.height/MH,w=Math.min(220,Math.max(120,(o[11]+18)*rx)),h=43;
    let x=Math.max(0,Math.min(im.width-w,(o[8]-65)*rx)),y=Math.max(0,Math.min(im.height-h,(o[9]+11)*ry-h/2));
    cut.width=Math.round(w*2.4);cut.height=Math.round(h*2.4);cc.drawImage(im,x,y,w,h,0,0,cut.width,cut.height)
  }
  $('raw').textContent=proof===undefined?'Фрагмент панорамы':'Фрагмент подписи';
  $('raw').hidden=false;$('raw').removeAttribute('target');$('raw').removeAttribute('href');
  $('raw').onclick=e=>{e.preventDefault();app.photo(cut.toDataURL(),$('raw').textContent)};
 };
 im.onerror=()=>{if(cur===token)$('sample').hidden=true};
 im.src=proof===undefined?packedPhoto(file(active,'mid')):embedded(sheetKey(proof));
`);
text('Исходный кадр</a>','Фрагмент подписи</a>');
text('Выбери объект для сверки по исходной подписи.','При выборе объекта откроется фрагмент карты или проверенной подписи.');
text(`'+base+'mid/'+cur[0]+'.jpg">`, `'+packedPhoto('mid/'+cur[0]+'.jpg')+'">`);
text("Показана уменьшенная панорама. Кнопка «Снимок HD» открывает исходное разрешение.","Встроенная панорама шириной 3200 пикселей. Нажмите «Панорама», чтобы открыть её отдельно.");
text('Снимок HD','Панорама');
text('Ошибка отрисовки. Откройте PNG в папке макетов.','Ошибка отрисовки. Сохраните макет в SVG.');
text('Весь кадр</a>','Увеличить подпись</a>');
text("$('raw').href=path;$('state').href=",`$('raw').hidden=true;$('raw').removeAttribute('target');$('raw').removeAttribute('href');$('state').href=`);
cut('   let left=Math.max(0,x-72)', 'function render(){',`   let w=Math.min(512,Math.max(310,word.length*15+190)),h=88;
   c.width=w*2;c.height=h*2;c.style.maxWidth=c.width+'px';showEvidence(c.getContext('2d'),path,img,w,h);
   c.hidden=false;$('msg').textContent='';$('raw').hidden=false;
   $('raw').onclick=e=>{e.preventDefault();app.photo(c.toDataURL(),'Подпись · кадр '+shot)};
 };
 img.onerror=()=>{if(token===n)$('msg').textContent='Не удалось прочитать фрагмент'};img.src=embedded(sheetKey(path));
}
`);
text('Загрузка кадра…','Загрузка фрагмента…');
text("const tab={'Союзы.html':'alliances','Типы-карт-HD.html':'layouts','Сверка.html':'review','atlas.html':'world'}[name];","const tab={'Союзы.html':'alliances','Типы-карт-HD.html':'layouts','Сверка.html':'review','atlas.html':'world'}[name];");
let src=s.split('<script>')[1].split('</script>')[0];new vm.Script(src);
ok(!s.includes('C:/Users/'));ok(!s.includes('C:\\Users\\'));ok(!s.includes('MapSurveyHD/'));ok(!s.includes('Survey-2026'));
let dest='TilesSurvive-2026-12-15.html',tmp=work+dest+'.tmp';
let fd=fs.openSync(tmp,'w');
function write(x){fs.writeFileSync(fd,x)}
const parts=s.split('<script>');ok.equal(parts.length,2);
write(parts[0]);
write('<div hidden aria-hidden="true">\n');
let index=[];
function embed(k,content,mime){
 ok(!index.includes(k));index.push(k);
 write('<script id="payload-'+k+'" type="application/octet-stream" data-mime="'+mime+'">'+content.toString('base64')+'</script>\n')
}
for(let rec of live){
 let i=rec.id;
 embed('states/'+i+'.webp',fs.readFileSync(work+'portal-webp/'+i+'.webp'),'image/webp');
 embed('mini/'+i+'.jpg',fs.readFileSync(out+dir+'mini/'+i+'.jpg'),'image/jpeg');
}
for(let z=3;z<=6;z++)for(const p of fs.readdirSync(out+'mosaic/'+z).sort()){
 if(!p.endsWith('.webp'))continue;
 let f='mosaic/'+z+'/'+p;embed(f,fs.readFileSync(out+f),'image/webp')
}
for(let i=0;i<14;i++)embed('proof/'+i+'.webp',fs.readFileSync(work+'share-proof/'+i+'.webp'),'image/webp');
for(let [file,n] of Object.entries({'Штаты.csv':2,'Типы-карт-HD.csv':2,'Союзы-по-штатам.csv':1,'Захваты.csv':1,'Сверка-тегов.csv':1,'Сверка-объектов.csv':1,'Макеты-карт/Объекты.csv':0,'Штаты-по-картам-HD.txt':0,'Покрытие.csv':0})){
 let t=read(out+file);
 if(n)t=t.trimEnd().split(/\r?\n/).map(l=>l.split(';').slice(0,-n).join(';')).join('\r\n')+'\r\n';
 ok(!t.includes('MapSurveyHD/'));ok(!t.includes('Survey-2026'));
 embed(file,Buffer.from(t),file.endsWith('.csv')?'text/csv;charset=utf-8':'text/plain;charset=utf-8')
}
write('</div>\n<script>'+parts[1]);fs.closeSync(fd);
fs.renameSync(tmp,out+dest);
console.log(dest,index.length,'embedded resources',fs.statSync(out+dest).size,'bytes');
