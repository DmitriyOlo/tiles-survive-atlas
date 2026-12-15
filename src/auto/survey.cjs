'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'').trimEnd();
const rows=f=>read(f).split(/\r?\n/).slice(1).filter(Boolean).map(l=>l.split(';'));
const check=(v,s)=>{if(!v)throw Error(s)};
const pad=n=>String(n).padStart(3,'0');
const mkdir=p=>fs.mkdirSync(p,{recursive:true});
function manifest(dir){
 const settings=read(path.join(dir,'settings.txt'));
 const [format,x,y,ext]=settings.split(';'),w=Number(x),h=Number(y);
 check(/^hd1;\d+;\d+;(png|jpg)$/.test(settings)&&h>=1080&&h<=2400&&w>=h*1.6&&w<=h*2.15,'Проверьте размер и формат в settings.txt.');
 const ids=new Set(),cells=new Set();
 const states=rows(path.join(dir,'Список.csv')).map(r=>{
  const [num,a,b,status,ruin,count,start,end]=r,id=+num,xy=[+a- +b,+a+ +b];
  check(/^[1-9]\d{0,7}$/.test(num)&&!ids.has(id),'Неверный или повторный номер штата '+num);
  check(/^-?\d+$/.test(a)&&/^-?\d+$/.test(b)&&xy.every(t=>Math.abs(t)<100000)&&!cells.has(xy.join()),'Ошибка координат № '+id);
  check(['готово','пропущен','снимается','увиден','в плане'].includes(status)&&/^\d+$/.test(count),'Неизвестный статус № '+id);
  cells.add(xy.join());ids.add(id);
  const state={id,x:xy[0],y:xy[1],status,s:status==='готово'?1:status==='пропущен'?2:0,
   count:+count,at:(end||'').match(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/)?.[0]||'',objects:[]};
  return state;
 }).sort((a,b)=>a.id-b.id);
 check(states.length,'Пустой список штатов.');
 const live=states.filter(t=>t.s===1);
 check(live.length||states.some(t=>t.s===2),'Пока нет завершённых штатов. Дождитесь окончания съёмки первого штата.');
 const survey={dir,settings,ext,w,h,states,live,normalWidth:Math.round(w*1398/Math.floor(.68*h))};
 return survey;
}
function prepare(survey,cache,width=3200){
 const {dir,ext,settings,live}=survey;
 for(const d of ['work/native','work/parsed2','photos'])mkdir(path.join(cache,d));
 const tasks=[];
 for(const t of live){
  const key=path.join(cache,'work/native',String(t.id));
  const map=path.join(dir,'maps',t.id+'.csv');
  const hash=crypto.createHash('sha256').update('media-v2|'+settings+'|'+width+'|'+read(map));
  const seen=new Set();
  const stamp=f=>{
   check(fs.existsSync(f),'Отсутствует файл '+path.relative(dir,f)+'. Восстановите его перед сборкой.');
   const s=fs.statSync(f);
   check(s.isFile()&&s.size>0,'Неверный файл '+path.relative(dir,f));
   hash.update('|'+path.basename(f)+'@'+s.size+'/'+s.mtimeMs);
  };
  t.frames=rows(map);
  check(t.frames.length===t.count&&t.count>0,'Не совпадает число кадров № '+t.id);
  for(const a of t.frames){
   check(/^\d{1,5}$/.test(a[0])&&!seen.has(+a[0])&&+a[6]>1&&+a[6]<6&&[+a[4],+a[5]].every(Number.isFinite),'Неверная привязка кадра № '+t.id);
   seen.add(+a[0]);
   stamp(path.join(dir,'raw',String(t.id),pad(a[0])+'.'+ext));
  }
  stamp(path.join(dir,'maps',t.id+'.jpg'));stamp(path.join(dir,'mini',t.id+'.jpg'));
  const token=hash.digest('hex');
  const same=fs.existsSync(key+'.ok')&&read(key+'.ok')===token;
  const scan=!same||!fs.existsSync(key+'.tsv');
  if(scan||!fs.existsSync(path.join(cache,'photos',t.id+'.jpg'))){
   tasks.push([t.id,token,+scan,[...seen].join(','),1,width].join('\t'));
   fs.rmSync(path.join(cache,'work/parsed2',t.id+'.json'),{force:true});
  }
 }
 fs.writeFileSync(path.join(cache,'tasks.tsv'),tasks.join('\n'));
 console.log('Панорамы и подписи • '+tasks.length+' в очереди, '+(live.length-tasks.length)+' в кэше');
 if(tasks.length)media(survey,cache);
}
function media(survey,cache,mode){
 const exe=path.join(root,'bin','AtlasMedia.exe');
 if(!fs.existsSync(exe))require('../../build.cjs').compile();
 execFileSync(exe,mode?[mode]:[],{cwd:cache,env:{...process.env,ATLAS_SURVEY:survey.dir+path.sep},stdio:'inherit',windowsHide:true});
}
module.exports={manifest,prepare,media,read,rows,pad,check,root,mkdir};
