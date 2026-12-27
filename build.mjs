import {build} from './scripts/bundle.mjs';
import {artBook,embedBook} from './scripts/field-art.mjs';
import {portraits} from './src/jianghu/hero-portrait.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const pkg=JSON.parse(await fs.readFile('package.json','utf8'));
const credits=[];
for(const id of [...Object.keys(pkg.dependencies),'quickselect']){
  const base=path.join('node_modules',id);
  const license=(await fs.readdir(base)).find(v=>/^LICEN[SC]E(\.md)?$/i.test(v));
  if(!license)throw new Error('No license for '+id);
  const info=JSON.parse(await fs.readFile(path.join(base,'package.json'),'utf8'));
  credits.push(id+' '+info.version+'\n'+(await fs.readFile(path.join(base,license),'utf8')).trim());
}
credits.push('Ma Shan Zheng · glyph subset\n'+await fs.readFile('art/OFL.txt','utf8'));
const practice=process.argv.includes('--practice'),preview=process.argv.includes('--preview');
const result=await build({absWorkingDir:process.cwd(),entryPoints:[practice?'./src/practice/main.js':'./src/main.js'],bundle:true,write:false,format:'iife',target:'es2020',
  loader:{'.png':'dataurl','.jpg':'dataurl','.css':'text','.html':'text','.woff2':'dataurl'},minify:true,legalComments:'none',charset:'utf8',logLevel:'warning'});
const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const start='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'+
  (preview?'<meta name="inkbound-preview" content="1">':'')+
  '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">'+
  '<meta name="application-version" content="'+pkg.version+'"><title>画中行 · '+(practice?'练剑场':'山野拾遗')+(pkg.version.includes('-')?' · '+pkg.version:'')+'</title><style>html,body{background:#ece7cd;margin:0;overflow:hidden;overscroll-behavior:none}canvas{display:block;width:100vw;height:100vh;touch-action:none;cursor:crosshair;user-select:none}</style></head>'+
  // Let the browser load two silent PCM samples concurrently with the art.
  // Never play this clip. Web Audio still starts only on the user's gesture.
  '<body><audio hidden preload="auto" src="data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA"></audio>'+
  '<canvas id="scroll" aria-label="画中行，WASD 移动，左键或 J 挥剑，Q 突击，E 解围，Shift 闪避，鼠标右键弹反，T 山河图，Tab 或 B 查看行囊与装备，G 追踪，L 江湖见闻，靠近人物或地标按 F 交互"></canvas>';
const notices=credits.join('\n\n').replaceAll('\r\n','\n');
const end='\n<!--\nOpen source notices\n'+notices.replaceAll('--','- -')+'\n--></body></html>';
const out=process.argv[2]||'dist/Inkbound.html';
await fs.mkdir(path.dirname(out),{recursive:true});
const target=await fs.open(out,'w');
async function embedStory(){
  const files={land:'river.png'};
  for(const [pose,{file}] of Object.entries(portraits))files['hero_'+pose]='hero/'+file;
  const pictures={};
  for(const [id,file] of Object.entries(files)){
    try{pictures[id]='data:image/png;base64,'+await fs.readFile('art/jianghu/portraits/'+file,'base64')}
    catch(e){
      if(e.code!=='ENOENT')throw e;
      console.warn('缺少剧情插画 '+file+'，插画对话将使用普通面板。');return;
    }
  }
  await target.writeFile('const INK_STORY='+JSON.stringify(pictures)+';\n');
}
try{
  await target.writeFile(start+'<script>');
  if(!practice){await embedBook(target,await artBook());await embedStory()}
  await target.writeFile(js+'</script>'+end);
}finally{await target.close()}
await fs.writeFile('LICENSES.txt',notices+'\n');
console.log('Built '+out+' ('+(100*(await fs.stat(out)).size/1048576|0)/100+' MiB, fully embedded)');
