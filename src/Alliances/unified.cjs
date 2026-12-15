'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const out=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(out,f),'utf8').replace(/\r\n/g,'\n');
const load=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const change=(v,a,b)=>{if(!v.includes(a))throw Error('Не найден фрагмент '+a);return v.replace(a,()=>b)};
let templates='',methods='';
function view(key,file,update){
 let a=read(file);
 let css=a.split('<style>')[1].split('</style>')[0].replaceAll(':root',':host').replace(/(?<![.#-])\bbody(?=[{ ,])/g,':host');
 let html=a.split('<body>')[1].split('<script>')[0];
 let js=a.split('<script>')[1].split('</script>')[0];
 if(!js||!html)throw Error('Неверный формат '+file);
 js=js.replaceAll('document.getElementById(','root.getElementById(').replaceAll('document.querySelector','root.querySelector');
 const v=update(html,js);html=v.html;js=v.js;
 css+='\n:host([hidden]){display:none!important}:host{display:block;height:100%;margin:0;scrollbar-color:#466575 transparent}'+v.css;
 templates+='<template id="'+key+'-ui"><style>'+css+'</style>'+html+'</template>\n';
 methods+='views.'+key+'=function(root,app){\n'+js+'\n'+v.end+'\n};\n';
}
view('world','atlas.html',(html,js)=>{
 const actions=html.match(/<nav id="actions"[\s\S]*?<\/nav>/)[0];
 html=html.replace(actions,'').replace('<aside>','<aside>'+actions);
 html=change(html,'<section id="layoutPanel"',`<div id="brief"><div id="stateDetail"></div>
 <div class="shortcuts"><button id="allies" data-jump="alliances">Союзы</button><button id="typical" data-jump="layouts">Макет</button><button id="allShots" data-frames>Кадры</button></div></div>
 <section id="layoutPanel"`);
 html=change(html,'<span id="gap">','<button id="hdLayer" aria-pressed="true" title="HD-панорамы поверх старой мозаики">HD включён</button><span id="gap">');
 js=change(js,'const first=byId.get(+location.hash.slice(1));','const first=null;');
 js=change(js,"if(hash)try{history.replaceState(null,'','#'+s.id)}catch{}","if(hash)app.changed(s.id);");
 js=js.replace(/^window.addEventListener\('hashchange'.*$/m,'').replaceAll("document.addEventListener('pointerdown'","root.addEventListener('pointerdown'").replace("document.addEventListener('keydown',e=>{","document.addEventListener('keydown',e=>{if(app.page!=='world'||e.target.tagName==='INPUT'||e.key==='/'||e.code==='Slash'||document.querySelector('dialog[open]'))return;");
 js=change(js,'function profile(){','function profile(){showInfo();');
 js=change(js,'function size(){','function size(){if(root.host.hidden)return;');
 js=change(js,'const above=w<760?210:w<1380||mode===3?168:98;', 'const above=w<760?210:w<1380||mode===3?196:112;');
 js=change(js,'if(real)mosaicLayer(c,visible,outline);','if(real){mosaicLayer(c,visible,outline);hdLayer(c,visible)}');
 js=change(js,"const startByType=false;",load('hd-layer.js')+'\nconst startByType=false;');
 js=change(js,'rasterW*2.7','5036*2.25');
 js=change(js,'rasterW/(fit*dpr)',"(showHD&&selected.layout!==5?5036:rasterW)/(fit*dpr)");
 js=change(js,"if(el.textContent!==label)el.textContent=label;",`const desc=showHD&&selected.layout!==5&&step()>=36?'№ '+selected.id+' · HD':label;
 if(el.textContent!==desc)el.textContent=desc;`);
 js=js.replace('Из 9 853 кадров собрана мозаика, покрывающая','Для 448 живых штатов есть HD-панорамы. Для руин сохранён общий обзор. Из 9 853 ранних кадров собрана мозаика, покрывающая').replace('Последний кадр — ','Последний кадр обзорной съёмки — ');
 const css=`
 :host{display:flex;flex-direction:column;overflow:hidden;--base:#10232f;--surface:#152e3b;--edge:#304956;--gold:#80e7cf}
 header{display:none!important}main{height:100%}#actions{display:flex;justify-content:space-between;gap:4px;padding:4px 14px;min-height:44px;background:#102433;z-index:8}
 #actions>i{margin-left:auto}#actions #faves{padding:5px 8px}#faves span{display:inline}#saved{left:8px;right:8px;top:100%;width:auto}
 #cover{height:clamp(113px,18vh,182px)}
 #brief{padding:0 var(--pad) 14px}#stateDetail{color:#b4cad2;font-size:13px;margin:0 0 9px}#quick{padding-bottom:10px}
 .shortcuts{display:flex;gap:6px}.shortcuts button{flex:1;background:#20404a;border:1px solid #335866;color:#9be5d6;padding:7px 3px;font-size:13px}
 #hdLayer{font-size:12px;width:auto;padding:5px 8px;background:#224453;border-radius:6px}#hdLayer[aria-pressed=true]{color:#8bf4cf}
 @media(max-width:1100px){#gap{display:none}#modes{max-width:calc(100% - 24px);overflow:auto;scrollbar-width:thin}#modes button{font-size:12px;padding:0 7px}}
 @media(max-width:720px){#cover{height:75px}aside:not(.open) #actions,aside:not(.open) #brief{display:none}#modes button{font-size:11px;padding:0 6px}#hdLayer{font-size:11px}#coverage{max-width:calc(100% - 18px);white-space:nowrap}#percent{font-size:11px}}
 `;
 return {css,js,html,end:`return {open(id,o){size();const target=byId.get(id);
 if(target!==selected||o.search||o.overview)choose(target,false,false);
 if(o.overview){changeMode(0,true);go(...worldCenter,1,true)}
 else if(o.search||id!==this.last||o.init){if(mode===3)sequence(id);if(o.init||o.search||this.last!==undefined)focusState();else if(id!==1117)focusState()}
 this.last=id;invalidate()},suspend(){this.last=selected.id;pause();cancel();closeMenus();needed=[];for(let key of hdCache.keys())if(key.startsWith('maps/'))hdCache.delete(key)},selected:()=>selected.id};`};
});
view('alliances','Союзы.html',(html,js)=>{
 html=html.replace(/<header>[\s\S]*?<\/header>/,'').replace('<main>',`<main>`).replace('<input type="search" aria-label="Номер штата" id="search"', '<input hidden type="search" aria-label="Номер штата" id="search"')
 .replace('Поиск по снимкам','Поиск по союзам')
 .replace('<a id="original" class="chip ice" target="_blank">Снимок HD ↗</a>',`<div id="stateActions"><button class="chip" data-frames>Кадры</button><a id="original" class="chip ice">Снимок HD</a></div>`)
 .replace('Исходный кадр ↗','Исходный кадр').replace('Жёлтая точка означает, что тег стоит сверить по подписи.','Все 803 спорные записи проверены. Изменения собраны в разделе «Сверка».');
 html=html.replace('<div id="stage">','<div id="stage"><div id="ruin" hidden><h3>Руины</h3><p>Детальная съёмка для этого штата пропущена.</p><button class="chip ice" data-jump="world">Показать на карте</button></div>');
 js=js.replace(/^\$\('numStates'\).*$/m,'').replace(/^\$\('date'\).*$/m,'').replace(/^\s*\$\('layout'\)\.href=.*$/m,'')
 .replace('JSON.parse($(\'data\').textContent)','app.db')
 .replace('window.onresize=resize;resize();update(false);','new ResizeObserver(()=>{if(!root.host.hidden)resize()}).observe(cv);resize();update(false);');
 js=change(js,'if(!s)return;active=s;filter=\'\';',`if(!s)return;active=s;filter='';app.changed(s.id);
 const ruin=s.s!==1;
 for(const id of ['tools','toggle','proof','stateActions','map'])$(id).hidden=ruin;
 $('ruin').hidden=!ruin;root.querySelector('article').hidden=ruin;root.querySelector('main').classList.toggle('ruins',ruin);
 if(ruin){cur++;point=null;thumb=full=null;view=[];$('title').textContent='Штат № '+s.id;$('meta').textContent='Руины · без HD-снимков';for(const el of $('states').children)el.classList.toggle('active',false);return}`);
 js=js.replace('if(!active)return;','if(!active||active.s!==1)return;');
 js=js.slice(0,js.indexOf('let initial=states.find'));
 const css=`:host{overflow:auto}#search{display:none!important}
 main{height:100%;min-height:495px}main.ruins{grid-template-columns:235px auto}
 #stateActions{display:flex;gap:6px}#stateActions .chip{padding:6px 9px;color:#90ead7;border:1px solid #406070;background:#1a3342;border-radius:7px;font-size:13px;white-space:nowrap}
 #ruin{position:absolute;inset:0;display:grid;align-content:center;justify-items:center;gap:14px;text-align:center;padding:18px}
 #ruin h3{font-size:30px}
 #heading{padding:11px 16px;flex-wrap:wrap}
 #heading h2{font-size:21px}
 @media(max-width:1120px){main{grid-template-columns:184px minmax(270px,1fr) 205px}main.ruins{grid-template-columns:184px auto}}
 @media(max-width:850px) and (min-width:701px){main{display:grid;grid-template-columns:154px minmax(260px,1fr) 177px}main.ruins{grid-template-columns:154px auto}aside,article,#states{max-height:none;height:auto}.center{height:auto;min-height:460px}#proof{flex-wrap:wrap}#sample{max-width:100%;margin:0}#proof .tag{font-size:12px}#hint{display:none}.entry{padding:9px}.pad{padding:9px}#heading h2{font-size:17px}#heading{padding:9px}#stage{min-height:180px}}
 @media(max-width:700px){main{height:auto;min-height:0}aside{max-height:239px}#states{min-height:75px}.center{height:70dvh;min-height:530px}article{height:400px}aside details{display:none}#proof{padding:10px}}
 `;
 return {html,js,css,end:`return {open(id,o){let s=app.statesById.get(id);
 if(o.tag||o.search||active?.id!==id){
 $('search').value='';$('alliance').value=o.tag||'';$('strict').checked=!!o.tag;update(false);choose(s,o.tag||'');
 let node=Array.from($('states').children).find(t=>t.sid===id);if(node)$('states').scrollTop=node.offsetTop-$('states').offsetTop-65;
 }resize()},selected:()=>active?.id,suspend(){full=null;drag=null;}};`};
});
view('layouts','Типы-карт-HD.html',(html,js)=>{
 html=html.replace(/<header>[\s\S]*?<\/header>/,'').replace('<div><label for="query">','<div hidden><label for="query">');
 js=change(js,'cur=s;let [num','cur=s;app.changed(id);let [num');
 js=change(js,"model.pp.length+' объектов на схеме'","'Объектов на схеме · '+model.pp.length");
 js=js.replace("if(model||states[n-1]){try{history.replaceState(null,'','#'+cur[0])}catch{}}",'');
 js=js.slice(0,js.lastIndexOf('choose(states[Number(location.hash'));
 js=js.replace('Оригинал HD ↗','Снимок HD').replace('Союзы ↗','Союзы').replace('открывает исходное разрешение','открывает исходное разрешение').replace('Ссылка «Оригинал HD»','Кнопка «Снимок HD»');
 const css=`:host{overflow:auto}.body{height:100%}
 main{min-height:460px}#layers p{font-size:12px}#state{font-size:19px}
 @media(min-width:701px) and (max-width:850px){main{display:grid;grid-template-columns:174px minmax(0,1fr) 170px}aside{max-height:none}#ids{grid-template-columns:repeat(3,1fr)}article{display:flex}#kinds{grid-template-columns:1fr}#kinds button{padding:7px 6px}section{height:auto;min-height:360px}.legend button{font-size:12px}}
 @media(max-width:700px){.body{height:auto}aside{max-height:255px;padding:10px}#kinds button{padding:6px}section{min-height:440px}}
 `;
 return {html,js,css,end:`return {open(id,o){if(!cur||cur[0]!==id||o.search)choose(id);view()},selected:()=>cur[0]};`};
});
view('review','Сверка.html',(html,js)=>{
 html=html.replace(/<header>[\s\S]*?<\/header>/,'').replace('<input id="q"','<div class="row"><button id="limit"></button><input id="q"').replace('aria-label="Штат или тег"></nav>','aria-label="Штат или тег"></div></nav>').replace('Весь кадр ↗','Весь кадр').replace('По запросу нет записей','По запросу нет записей');
 html=html.replace('<div id="matches"></div>','<div id="matches"></div><button id="resetScope" hidden>Показать все штаты</button>');
 js=change(js,"let tab=0,last,token=0;","let tab=0,last,token=0,scope=true,chosen=0;");
 js=change(js,'function select(row,el){',`function select(row,el){chosen=row[0];app.changed(chosen);if(!scope)$('limit').textContent='Только № '+chosen;`);
 js=change(js,'let rows=data.filter((r,i)=>','let rows=data.filter((r,i)=>(!scope||r[0]===chosen)&&');
 js=change(js,"$('tabs').replaceChildren();",`$('resetScope').hidden=rows.length>0;
 $('limit').textContent=scope?'№ '+chosen+' ×':'Только № '+chosen;$('limit').className=scope?'active':'';
 $('tabs').replaceChildren();`);
 js=js.replace("b.textContent=f;",`b.textContent=scope?f.split(' · ')[0]:f;`);
 js=js.replace("if(!i)select(r,tr);","if(!i)select(r,tr);").replace("По запросу нет записей в этой вкладке.","В этой выборке записей нет. Все спорные теги проверены.");
 js=js.replace("$('q').oninput=render;render();",`$('q').oninput=()=>{scope=false;render()};
 $('limit').onclick=()=>{scope=!scope;$('q').value='';render()};
 $('resetScope').onclick=()=>{scope=false;tab=0;$('q').value='';render()};`);
 const css=`:host{overflow:auto}#body{height:100%}nav{padding:12px 17px}nav button{font-size:13px;padding:7px 9px}#q{min-width:130px;width:175px}
 #resetScope{margin:0 14px 14px}
 @media(max-width:960px){th,td{font-size:13px;padding:8px}aside{padding:14px}}
 @media(max-width:850px){#body{height:auto}}
 `;
 return {html,js,css,end:`return {open(id,o){if(chosen!==id||o.search||!chosen){
 chosen=id;scope=true;$('q').value='';tab=data.some(r=>r[0]===id&&r[3]==='исправлен')?0:data.some((r,i)=>r[0]===id&&i<803)?2:data.some(r=>r[0]===id&&r[3]!=='Повтор объекта')?3:data.some(r=>r[0]===id)?4:2;
 render()}},selected:()=>chosen};`};
});
const output=load('site.html').replace('@@TEMPLATES',()=>templates).replace('@@METHODS',()=>methods);
new vm.Script(output.split('<script>')[1].split('</script>')[0]);
const write=(name,body)=>{
 let file=path.join(out,name),temp=file+'.writing';
 fs.writeFileSync(temp,body);fs.renameSync(temp,file)
};
write('index.html',output);
for(const [file,route] of [['Союзы.html','alliances/327'],['Сверка.html','review/768'],['Типы-карт-HD.html','layouts/1104'],['atlas.html','world'],['Типы-карт.html','layouts/1104']]){
 const original=read(file);
 if(original.includes('id="atlas-entry"'))continue;
 const hook=`<script id="atlas-entry">(()=>{const n=Number(location.hash.slice(1));location.replace('index.html#'+(n>0&&n<=1117?'${route.split('/')[0]}/'+n:'${route}'))})()</script>`;
 write(file,change(original,'<head>','<head>'+hook))
}
console.log('Главная страница готова. Откройте index.html.');
