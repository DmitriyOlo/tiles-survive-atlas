const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8');

const world=JSON.parse(read('outputs/world.json'));
const icons={
 spiral:'<path d="M12 12h3v3H9V9h9v9H6V6h15v15H3V3h18"/>',
 play:'<path fill="currentColor" d="M7 4.5 19 12 7 19.5Z"/>',pause:'<path stroke-width="4" d="M8 5v14M16 5v14"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
 star:'<path d="m12 2.4 3 6.3 7 1-5 4.9 1.15 7-6.15-3.3-6.15 3.3 1.16-7L2 9.7l7-1z"/>',
 info:'<circle cx="12" cy="12" r="9.3"/><path d="M12 16.3v-5M12 7.6v.3"/>',
 full:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
 reduce:'<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
 pin:'<circle cx="12" cy="10" r="3"/><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/>',
 fit:'<path d="M3 9V5h4M17 5h4v4M21 15v4h-4M7 19H3v-4"/><path d="m12 8 5 4-5 4-5-4z"/>',
 photo:'<path d="M3.5 7H7l1.9-3h6.2L17 7h3.5A1.5 1.5 0 0 1 22 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5v-10A1.5 1.5 0 0 1 3.5 7Z"/><circle cx="12" cy="13" r="4"/>',
 focus:'<circle cx="12" cy="12" r="7.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle fill="currentColor" cx="12" cy="12" r="1"/>',
 view:'<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
 hash:'<path d="M10 3 6 21M18 3l-4 18M4 9h17M3 15h17"/>',
 border:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 3v18M3 12h18" stroke-dasharray="2 3"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
 hide:'<path d="m3 3 18 18M9 5.5Q16 3 22 12a20 20 0 0 1-3.3 4.1M6 7Q3 9 2 12q5.5 9 14 6M10 10a3 3 0 0 0 4 4"/>',
 arrow:'<path d="M5 19 18 6M6 6h12v12"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 db:'<ellipse cx="12" cy="5.6" rx="8" ry="3.3"/><path d="M4 5.6v12.8c0 4.4 16 4.4 16 0V5.6M4 12c0 4.4 16 4.4 16 0"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
 mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
 move:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m4 10 3 3 3-3m4-10 3 3-3 3"/>',
 left:'<path d="m14 6-6 6 6 6"/>',
};
const svg=Object.entries(icons).map(([id,path])=>'<symbol id="i-'+id+'" viewBox="0 0 24 24">'+path+'</symbol>').join('');
const d=world.states.map(s=>[s.id,...s.center,['governor_shown','ruins','unknown'].indexOf(s.status),...Object.values(s.borders).map(b=>['crossed','adjacent_by_position','no_crossing_observed','unexplored'].indexOf(b.check)),s.number_image,s.status_image]);
assert(d.every(s=>s.slice(3,8).every(v=>v>=0)));
const coverage=read('work/coverage.tsv').trim().split(/\r?\n/).map(x=>x.split('\t').map(Number));
assert(coverage.length===1117&&coverage.every(([id,n,t],i)=>id===i+1&&n>0&&n<=t&&t===2*1278*904));
const sum=j=>coverage.reduce((n,a)=>n+a[j],0);
const tiles=Array.from({length:7},(_,i)=>require('./tiles.json')[i].map(k=>{
 assert(/^\d+_\d+\.webp$/.test(k));const [x,y]=k.slice(0,-5).split('_').map(Number);return x+y*128
}));
const meta={layouts:require('./map-types.json'),last:world.last_observation_local,count:world.counts,outline:world.outline_of_observed_states,
 tiles,coverage:[sum(1)/sum(2),...coverage.map(v=>v[1]/v[2])].map(r=>Math.round(r*1000)/10)};
fs.writeFileSync('outputs/Покрытие.csv','\ufeffШтат;Снято, %;Пикселей со снимков;Пикселей всего\r\n'+coverage.map(([id,n,t])=>[id,meta.coverage[id].toFixed(1).replace('.',','),n,t].join(';')).join('\r\n')+'\r\n');
const source=read('work/atlas-map.js').replace('/*DATA*/',()=>JSON.stringify(d)).replace('/*META*/',()=>JSON.stringify(meta));
const js=read('work/art.js')+'\n'+source+'\n'+read('work/tiles.js')+'\n'+read('work/controls.js');
new Function(js);
const html=read('work/page.html').replace('@@CSS',()=>read('work/style.css')).replace('@@ICONS',()=>svg).replace('@@APP',()=>js).replaceAll(/\{icon:(\w+)\}/g,(_,n)=>{assert(icons[n]);return '<svg class="icon" aria-hidden="true"><use href="#i-'+n+'"/></svg>'});
assert(!/https?:|@import|<script src/i.test(html));
fs.writeFileSync('outputs/atlas.html',html);
fs.writeFileSync('outputs/Типы-карт.html',html.replace('const startByType=false','const startByType=true'));
console.log('States',d.length,'KB',Math.round(Buffer.byteLength(html)/1024));
