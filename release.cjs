'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {compile}=require('./build.cjs');
const assert=require('node:assert/strict');
const root=__dirname,dist=path.join(root,'dist');
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const runtime=path.resolve(process.argv[2]||'runtime');
for(const [file,expected] of [
 ['node.exe','f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825'],
 ['LICENSE','8cc9bb466b19fc7e7cc99d03e9df1132021fda8b01eea2624c58bb372dbef576']
])assert.equal(sha(path.join(runtime,file)),expected,'Нужен оригинальный Node.js 22.24.0 win-x64');
compile();
fs.mkdirSync(dist,{recursive:true});
const staging=fs.mkdtempSync(path.join(dist,'stage-'));
const name='TilesSurviveAtlas';
const base=path.join(staging,name);
function add(src,dest){
 const dst=path.join(base,dest);
 fs.mkdirSync(path.dirname(dst),{recursive:true});
 fs.copyFileSync(path.resolve(root,src),dst);
}
add('bin/MapSurveyLive2.exe','TilesSurviveAtlas.exe');
add('bin/RestoreTilesSize.exe','RestoreTilesSize.exe');
add('bin/AtlasMedia.exe','app/bin/AtlasMedia.exe');
add('QUICKSTART.txt','START.txt');
for(const f of ['node.exe','LICENSE'])add(path.join(runtime,f),'app/runtime/'+f);
for(const f of ['classify.cjs','exports.js','grid.svg','pipeline.cjs','publish.cjs','recognition.cjs',
 'reference.json','survey.cjs','viewer.css','viewer.html','viewer.js']){
 add('src/auto/'+f,'app/src/auto/'+f);
}
for(const f of ['classes.cjs','collect-tags.cjs','decode-tags.cjs','glyphs.json','group-tags.cjs','learn-tags.cjs','level.json','type.json'])
 add('src/Alliances/'+f,'app/src/Alliances/'+f);
const zip=path.join(dist,'TilesSurviveAtlas-Windows-x64.zip');
execFileSync('tar.exe',['-a','-cf',zip,'-C',staging,name],{stdio:'inherit'});
console.log(zip,fs.statSync(zip).size,sha(zip));
