'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = __dirname;
const sample = path.join(root, 'samples', '2026-12-15');
const name = 'TilesSurvive-2026-12-15.html';
const digest = 'fe510cbe5b88e25aa3c493c6cafca643ac9c904f1df4631891d1c44a8c9f6573';
const survey = 'MapSurveyHD/HD-20261215-024625-a747';
const src = path.join(root, 'src');
const bin = path.join(root, 'bin');
const mkdir = dir => fs.mkdirSync(dir, {recursive: true});
const copy = (a,b) => fs.cpSync(a,b,{recursive:true});
const read = f => fs.readFileSync(f,'utf8');
const env = {...process.env};
delete env.ATLAS_SURVEY;

function run(cwd, script, extra = {}) {
  execFileSync(process.execPath,[script],{cwd,env:{...env,...extra},stdio:'inherit'});
}

function buildSample(test) {
  const stage = path.join(root,'build','example');
  const work = path.join(stage,'work');
  const out = path.join(stage,'outputs');
  const dist = path.join(root,'dist');
  const ui = path.join(out,'Alliances');
  mkdir(dist);
  for (const dir of ['world','layouts','portable']) copy(path.join(src,dir),work);
  copy(path.join(src,'Alliances'),ui);
  // Keep the repository paths ASCII so Windows tar can unpack them in any locale.
  const tables = {
    'world.json':'world.json', 'states.csv':'Штаты.csv', 'alliances.csv':'Союзы-по-штатам.csv',
    'captures.csv':'Захваты.csv', 'review-tags.csv':'Сверка-тегов.csv',
    'review-objects.csv':'Сверка-объектов.csv'
  };
  for (const [source,filename] of Object.entries(tables)) {
    copy(path.join(sample,'tables',source),path.join(out,filename));
  }
  copy(path.join(sample,'data'),work);
  const surveyRoot = path.join(out,survey);
  copy(path.join(sample,'survey','mini'),path.join(surveyRoot,'mini'));
  copy(path.join(sample,'survey','settings.txt'),path.join(surveyRoot,'settings.txt'));
  copy(path.join(sample,'survey','states.csv'),path.join(surveyRoot,'Список.csv'));
  copy(path.join(sample,'panoramas'),path.join(work,'portal-webp'));
  copy(path.join(sample,'proof'),path.join(work,'share-proof'));
  copy(path.join(sample,'mosaic'),path.join(out,'mosaic'));
  const pack = read(path.join(work,'alliances.json'));
  const {data} = JSON.parse(pack);
  assert.equal(new Set(data.map(s=>s.id)).size,1117);
  assert.equal(data.filter(s=>s.s===1).length,448);
  assert.equal(data.filter(s=>s.s===2).length,669);
  assert.equal(data.reduce((n,s)=>n+s.a.length,0),47135);
  assert.equal(JSON.parse(read(path.join(work,'verified-view.json'))).length,892);
  const html = read(path.join(ui,'index-survey.html')).replace('@@PACK',()=>pack);
  fs.writeFileSync(path.join(out,'Союзы.html'),html);
  for(const script of ['work/atlas-build.cjs','work/build-atlas.cjs','work/write-html.cjs',
      'outputs/Alliances/unified.cjs','work/build-portable.cjs']) run(stage,script);
  const result = path.join(out,name);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(result)).digest('hex');
  console.log('SHA-256',hash);
  if(test) assert.equal(hash,digest,'Байты HTML отличаются от релиза за 15 декабря');
  fs.copyFileSync(result,path.join(dist,name));
  console.log(path.join(dist,name));
}

function compile() {
  if(process.platform!=='win32') throw Error('Для компиляции программ съёмки требуется Windows x64.');
  const csc = path.join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe');
  mkdir(bin);
  execFileSync(csc,['/nologo','/unsafe','/optimize+','/platform:x64','/codepage:65001',
    '/r:System.Drawing.dll','/r:System.Core.dll','/target:exe','/main:AtlasMedia',
    '/out:'+path.join(bin,'AtlasMedia.exe'),path.join(src,'auto/AtlasMedia.cs'),
    path.join(src,'Alliances/ScanNative.cs')],{stdio:'inherit'});
  for(const file of ['capture/MapSurveyLive2','capture/RestoreTilesSize','Alliances/ScanNative',
      'portable/ProofStore','layouts/ExportVector','layouts/Topology']) {
    const target = file.startsWith('capture/')?'winexe':'exe';
    const exe = path.join(bin,path.basename(file)+'.exe');
    execFileSync(csc,['/nologo','/unsafe','/optimize+','/platform:x64','/codepage:65001',
      '/r:System.Drawing.dll','/r:System.Core.dll','/r:System.Windows.Forms.dll',
      '/r:System.Xml.Linq.dll','/target:'+target,'/out:'+exe,path.join(src,file+'.cs')],{stdio:'inherit'});
    console.log(exe);
  }
}

// Each new capture gets its own workspace. No manual corrections from the sample are reused.
function recognize(input) {
  if(!input) throw Error('Укажите папку HD-… с исходными PNG.');
  const dir = fs.realpathSync(input);
  const cfg = read(path.join(dir,'settings.txt')).trim();
  assert.equal(cfg,'hd1;3654;2057;png','Распознавание настроено на PNG 3654 × 2057.');
  const rows = read(path.join(dir,'Список.csv')).trim().split(/\r?\n/).slice(1).map(l=>l.split(';'));
  const active = rows.filter(r=>r[3]==='готово');
  assert(active.length,'Готовых панорам пока нет.');
  for(const row of active) {
    assert(/^\d+$/.test(row[0]));
    const count = fs.readdirSync(path.join(dir,'raw',row[0])).filter(n=>/^\d+\.png$/i.test(n)).length;
    assert(count>0 && count===Number(row[5]),'Неполный комплект исходников штата '+row[0]);
  }
  const exe = path.join(bin,'ScanNative.exe');
  if(!fs.existsSync(exe)) compile();
  mkdir(path.join(root,'build'));
  const stage = fs.mkdtempSync(path.join(root,'build','survey-'));
  const out = path.join(stage,'outputs');
  const ui = path.join(out,'Alliances');
  mkdir(path.join(stage,'work'));
  copy(path.join(src,'Alliances'),ui);
  // A new collection has no layout labels or manually verified entries yet.
  const template = path.join(ui,'index-survey.html');
  fs.writeFileSync(template,read(template).replace('</style>','a[href^="Сверка.html"],#layout{display:none!important}</style>'));
  const options = {ATLAS_SURVEY:dir+path.sep};
  execFileSync(exe,[],{cwd:stage,env:{...env,...options},stdio:'inherit'});
  run(stage,'outputs/Alliances/register.cjs',options);
  console.log(path.join(out,'Союзы.html'));
}

module.exports = {compile};
if (require.main === module) switch(process.argv[2]||'build') {
  case 'atlas': require('./src/auto/pipeline.cjs').main(process.argv.slice(3)); break;
  case 'build': buildSample(false); break;
  case 'test': buildSample(true); break;
  case 'tools': compile(); break;
  case 'recognize': recognize(process.argv[3]); break;
  default: throw Error('Выберите build, test, tools или recognize <папка HD-…>');
}
