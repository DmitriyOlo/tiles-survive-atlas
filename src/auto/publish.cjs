'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {read,mkdir,check}=require('./survey.cjs');
const exportsForAtlas=require('./exports.js');
const src=f=>read(path.join(__dirname,f));
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');

function publish(data,dir,cache,out){
 const grid=src('grid.svg');
 const {tables,svg}=exportsForAtlas(data,grid);
 const ui=src('exports.js')+'\n'+src('viewer.js');
 new vm.Script(ui);
 const doc=src('viewer.html').replace('@@CSS',()=>src('viewer.css'))
   .replace('@@APP',()=>ui).replace('@@ATLAS',()=>json(data)).replace('@@GRID',()=>json(grid));
 const parts=doc.split('@@MEDIA');check(parts.length===2,'Отсутствует область вложений');
 const tmp=path.join(out,'Atlas.html.tmp'),final=path.join(out,'Atlas.html');
 const fd=fs.openSync(tmp,'w');
 const write=value=>fs.writeFileSync(fd,value);
 function embed(id,source){
  const b=fs.readFileSync(source);
  check(b.readUInt16BE()===0xffd8,'Повреждён JPEG '+id);
  write('<script type="application/octet-stream" id="'+id+'">'+b.toString('base64')+'</script>\n');
 }
 console.log('Упаковка фотографий в один HTML…');
 try{
  write(parts[0]);
  for(const t of data.states.filter(t=>t.s===1)){
   embed('mini-'+t.id,path.join(dir,'mini',t.id+'.jpg'));
   embed('map-'+t.id,path.join(cache,'photos',t.id+'.jpg'));
  }
  for(let i=0;i<data.pages;i++)embed('proof-'+i,path.join(cache,'proof',i+'.jpg'));
  write(parts[1]);
 }finally{fs.closeSync(fd)}
 const store=(name,body)=>{
  const p=path.join(out,name);fs.writeFileSync(p+'.tmp',body);fs.renameSync(p+'.tmp',p);
 };
 mkdir(path.join(out,'layouts'));
 for(const [name,create] of Object.entries(tables))store(name,create());
 for(let i=0;i<data.models.length;i++)store('layouts/'+String(i+1).padStart(2,'0')+'.svg',svg(i));
 store('atlas.json',JSON.stringify(data));
 fs.renameSync(tmp,final);
 console.log('Размер файла • '+(fs.statSync(final).size/1e6).toFixed(1)+' МБ');
}
module.exports={publish};
