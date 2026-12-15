'use strict';
const fs=require('node:fs'),path=require('node:path');
const {manifest,prepare,check,mkdir,read}=require('./survey.cjs');
const {classify}=require('./classify.cjs');
const {recognize}=require('./recognition.cjs');

function analyze(s,cache){
 prepare(s,cache);
 console.log('Сопоставление карт по расположению объектов…');
 classify(s);
 console.log('Определены макеты • '+s.live.filter(t=>t.model>=0).length+' / '+s.live.length);
 const cwd=process.cwd();
 try{
  process.chdir(cache);
  recognize(s,cache);
 }finally{process.chdir(cwd)}
 const dates=s.states.map(t=>t.at).filter(Boolean).sort();
 const finished=fs.existsSync(path.join(s.dir,'data.js'))&&/\bfinished\s*=\s*true\b/.test(read(path.join(s.dir,'data.js')))&&s.states.every(t=>t.s>0);
 return {states:s.states,models:s.models,kinds:s.kinds,pages:s.pages,finished,
  date:dates.at(-1)?.slice(0,10)||'Без даты',first:dates[0]||'',last:dates.at(-1)||'',
  resolution:s.w+' × '+s.h+' · '+s.ext.toUpperCase()};
}
function main(args){
 check(args[0],'Укажите папку HD-… с файлом Список.csv.');
 const dir=fs.realpathSync(args[0]),out=path.resolve(args[1]||path.join(dir,'Atlas'));
 mkdir(out);
 const cache=path.join(out,'.atlas-cache');
 mkdir(cache);
 const lock=path.join(cache,'running.pid');
 if(fs.existsSync(lock)){
  const pid=+read(lock);
  if(Number.isInteger(pid)&&pid>0){
   try{process.kill(pid,0);throw Error('Для этой папки уже идёт сборка.')}
   catch(e){if(e.code!=='ESRCH')throw e}
  }
  fs.rmSync(lock,{force:true});
 }
 fs.writeFileSync(lock,String(process.pid),{flag:'wx'});
 try{
  const original=read(path.join(dir,'Список.csv'));
  const s=manifest(dir);
  console.log('Штатов в списке • '+s.states.length+'   С панорамами • '+s.live.length);
  const data=analyze(s,cache);
  check(read(path.join(dir,'Список.csv'))===original,'Список изменился. Приостановите съёмку и повторите сборку.');
  require('./publish.cjs').publish(data,dir,cache,out);
  console.log('Готово • '+path.join(out,'Atlas.html'));
 }finally{fs.rmSync(lock,{force:true})}
}
module.exports={main,analyze};
if(require.main===module){
 try{main(process.argv.slice(2))}
 catch(e){console.error('Не удалось собрать атлас. '+e.message);process.exitCode=1}
}
