'use strict';
// Export geometry only. All state numbers, label readings and snapshot dates stay in the example.
const path=require('node:path');
const fs=require('node:fs');
const out=path.join(__dirname,'../../build/example/work');
const {models,kinds}=require(path.join(out,'drawings.json'));
const anchors=require(path.join(out,'anchors.json'));
const round=v=>Math.round(v*10)/10;
const ref={
 kinds:[...kinds,['Отметка','#64738a','circle']],
 models:models.map(m=>({name:m.name+(m.side?' · посты '+m.side:''),group:m.k,pins:m.pp})),
 anchors:anchors.map(g=>g.filter(t=>t.v>=.44).map(t=>[round(t.x),round(t.y)]))
};
fs.writeFileSync(path.join(__dirname,'reference.json'),JSON.stringify(ref)+'\n');
fs.copyFileSync(path.join(out,'grid.svg'),path.join(__dirname,'grid.svg'));
