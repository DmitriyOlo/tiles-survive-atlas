'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {manifest,prepare,root,mkdir}=require('../src/auto/survey.cjs');
const {identify}=require('../src/auto/classify.cjs');
const {main}=require('../src/auto/pipeline.cjs');
const ref=require('../src/auto/reference.json');
const formats=require('../src/auto/exports.js');

const models=structuredClone(ref.models);
const spots=g=>g.map(([x,y])=>({x,y,width:200}));
for(const [i,group] of ref.anchors.entries()){
 const sample=spots(group);
 if(i===4){
  for(let j=4;j<12;j++){
   const posts=ref.models[j].pins.filter(([k])=>ref.kinds[k][0]==='Торговый пост');
   const points=posts.map(([,,x,y])=>({x:x-1311.5,y:y-938.4,width:320}));
   assert.equal(identify(sample.concat(points),models).model,j);
  }
  assert.equal(identify(sample,models).model,-1);
 }else assert.equal(identify(sample,models).model,i);
}
assert.equal(identify([],models).model,-1);
const unseen=spots(Array.from({length:32},(_,i)=>[-320+i*20,112+i%2*34]));
const fresh=identify(unseen,models).model;
assert(fresh>=12);assert.equal(identify(unseen,models).model,fresh);
const base=path.join(root,'build');
mkdir(base);
const dir=fs.mkdtempSync(path.join(base,'auto-test-'));
fs.writeFileSync(path.join(dir,'settings.txt'),'hd1;3654;2057;png');
const save=entries=>fs.writeFileSync(path.join(dir,'Список.csv'),'id;a;b;status;ruin;count;first;last;image\r\n'+entries.join('\r\n'));
const ruin='2191;0;0;пропущен;руины;0;;;',planned='2604;1;0;в плане;;0;;;';
save([ruin,planned]);main([dir]);
const read=f=>fs.readFileSync(path.join(dir,'Atlas',f),'utf8');
const result=JSON.parse(read('atlas.json'));
assert.equal(result.states.length,2);
assert.equal(result.finished,false);
assert.equal(result.pages,0);
assert.deepEqual(formats(result,'').neighbours(result.states[0]),[undefined,undefined,undefined,2604]);
const page=read('Atlas.html');
assert(!page.includes('@@')&&!page.includes(dir)&&!page.includes('HD-20261215')&&!page.includes('id="map-2191"'));
assert(!/src="https?:|href="https?:/.test(page));
save([ruin,ruin]);assert.throws(()=>manifest(dir),/номер/);
save([ruin,'2604;0;0;в плане;;0;;;']);assert.throws(()=>manifest(dir),/координат/);
save([ruin,'2604;1;0;готово;;27;;;']);
assert.throws(()=>prepare(manifest(dir),path.join(dir,'test')),/ENOENT|Отсутствует/);
assert.equal(read('Atlas.html'),page);
console.log('OK · classification, unknown layouts, partial and duplicate states, missing source data, offline HTML');
