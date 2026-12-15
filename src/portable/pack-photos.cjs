const fs=require('fs'),cp=require('child_process');
const a='outputs/MapSurveyHD/HD-20261215-024625-a747/',dest='work/portal-webp/';
const ids=fs.readFileSync(a+'Список.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(';')).filter(r=>r[3]==='готово').map(r=>+r[0]);
fs.mkdirSync(dest,{recursive:true});
let queue=ids.slice(),done=0,bytes=0,start=Date.now();
function step(){
 if(!queue.length)return;let id=queue.shift(),file=dest+id+'.webp';
 if(fs.existsSync(file)&&fs.statSync(file).size>5000){done++;bytes+=fs.statSync(file).size;return step()}
 cp.execFile('ffmpeg',['-hide_banner','-loglevel','error','-threads','1','-i',a+'maps/'+id+'.jpg','-filter_threads','1','-vf','scale=3200:-2:flags=lanczos','-c:v','libwebp','-quality','76','-compression_level','3','-threads','1','-y',file],{windowsHide:true},(error)=>{
 if(error)throw error;
 done++;bytes+=fs.statSync(file).size;if(done%50===0||done===ids.length)console.log('Done',done,Math.round(bytes/1048576)+' MiB',Math.round((Date.now()-start)/1000)+'s');step();
 });
}
for(let n=0;n<4;n++)step();
