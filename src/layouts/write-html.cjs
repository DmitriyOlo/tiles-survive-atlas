const fs=require('fs'),draw=require('./drawings.json'),dir='outputs/Макеты-карт/';
const template=fs.readFileSync('work/typology.html','utf8');
for(let m of [...draw.models,draw.blank])m.pic=fs.readFileSync(dir+m.file,'utf8');
const pack=p=>JSON.stringify(p).replaceAll('<','\\u003c');
for(let local of [false,true]){
 let links=local?'<a href="Союзы.html">Союзы</a><a href="Сверка.html">Сверка</a><a href="Типы-карт-HD.csv" download>↓ Таблица</a><a href="Штаты-по-картам-HD.txt" download>↓ Списки</a><a href="Макеты-карт.zip" download>↓ Все макеты</a>':'<a href="Штаты.csv" download>↓ Штаты</a><a href="Объекты.csv" download>↓ Координаты</a><a href="Штаты.txt" download>↓ Списки</a>';
 fs.writeFileSync(local?'outputs/Типы-карт-HD.html':dir+'Макеты.html',template.replace('@@JSON',()=>pack({...draw,local})).replace('@@LINKS',links));
}
if(fs.existsSync('work/verification.html'))fs.writeFileSync('outputs/Сверка.html',fs.readFileSync('work/verification.html','utf8').replace('@@JSON',()=>pack(require('./verified-view.json'))));
