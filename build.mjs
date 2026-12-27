import {packageArt,bootstrap} from './scripts/package-art.mjs';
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
const packed=!practice&&!preview&&process.argv.includes('--pack');
const out=process.argv.slice(2).find(a=>!a.startsWith('--'))||(packed?'dist/Inkbound-pack.html':'dist/Inkbound.html');
const dir=path.resolve(path.dirname(out));
const asset=packed?'file':'dataurl';
const result=await build({...(packed?{outfile:path.join(dir,'game.js'),assetNames:'assets/[name]-[hash]'}:{}),absWorkingDir:process.cwd(),entryPoints:[practice?'./src/practice/main.js':'./src/main.js'],bundle:true,write:false,format:'iife',target:'es2020',
  loader:{'.png':asset,'.jpg':asset,'.css':'text','.html':'text','.woff2':asset},minify:true,legalComments:'none',charset:'utf8',logLevel:'warning'});
const js=packed?bootstrap:result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const start='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'+
  (preview?'<meta name="inkbound-preview" content="1">':'')+
  '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">'+
  '<meta name="application-version" content="'+pkg.version+'"><title>画中行 · '+(practice?'练剑场':'山野拾遗')+(pkg.version.includes('-')?' · '+pkg.version:'')+'</title><style>html,body{background:#ece7cd;margin:0;overflow:hidden;overscroll-behavior:none}canvas{display:block;width:100vw;height:100vh;touch-action:none;cursor:crosshair;user-select:none}</style></head>'+
  // Let the browser load two silent PCM samples concurrently with the art.
  // Never play this clip. Web Audio still starts only on the user's gesture.
  (practice?'':'<style>#inkbound-loading{position:fixed;inset:0;z-index:20;display:grid;place-items:center;background:radial-gradient(ellipse at center,#f7efd8,#d8c9a9);color:#1b4b43;font:clamp(18px,2.2vw,30px)/1.6 KaiTi,STKaiti,serif;letter-spacing:.12em}#inkbound-loading[hidden]{display:none}#inkbound-loading .loading-sheet{width:min(78vw,520px);padding:2.1em 2em 1.8em;text-align:center;background:#fff8e9e8;border:1px solid #a88656;box-shadow:0 12px 38px #4a372b30}#inkbound-loading .loading-title{font-size:1.25em}#inkbound-loading .loading-status{margin-top:.55em;font-size:.66em;letter-spacing:.04em;color:#6c4a2f}#inkbound-loading progress{display:block;width:100%;height:.45em;margin:1.2em 0 .45em;accent-color:#1d594f}#inkbound-loading button{margin-top:1em;padding:.35em .95em;color:#fff4d8;background:#1d594f;border:1px solid #98713b;font:inherit;font-size:.65em;cursor:pointer}</style>')+
  '<body>'+(practice?'':'<div id="inkbound-loading" role="status" aria-live="polite"><div class="loading-sheet"><div class="loading-title">\u6b63\u5728\u5c55\u5f00\u753b\u5377</div><progress max="7" value="0"></progress><div class="loading-status">\u6b63\u5728\u51c6\u5907\u5c71\u6cb3\u3001\u4eba\u7269\u4e0e\u7b14\u58a8</div><button type="button" hidden>\u91cd\u65b0\u5c55\u5f00</button></div></div>')+
  '<audio hidden preload="auto" src="data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA"></audio>'+
  '<canvas id="scroll" aria-label="\u753b\u4e2d\u884c\uff0cWASD \u79fb\u52a8\uff0c\u5de6\u952e\u6216 J \u6325\u5251\uff0cQ \u7a81\u51fb\uff0cE \u89e3\u56f4\uff0cShift \u95ea\u907f\uff0c\u9f20\u6807\u53f3\u952e\u5f39\u53cd\uff0cT \u5c71\u6cb3\u56fe\uff0cTab \u6216 B \u67e5\u770b\u884c\u56ca\u4e0e\u88c5\u5907\uff0cG \u8ffd\u8e2a\uff0cL \u6c5f\u6e56\u89c1\u95fb\uff0c\u9760\u8fd1\u4eba\u7269\u6216\u5730\u6807\u6309 F \u4ea4\u4e92"></canvas>';
const notices=credits.join('\n\n').replaceAll('\r\n','\n');
const end='\n<!--\nOpen source notices\n'+notices.replaceAll('--','- -')+'\n--></body></html>';
if(packed){
  await packageArt(dir,result);
  await fs.writeFile(path.join(dir,'game.js'),result.outputFiles.find(f=>f.path===path.join(dir,'game.js')).contents);
}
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
  if(!practice&&!packed){await embedBook(target,await artBook());await embedStory()}
  await target.writeFile(js+'</script>'+end);
}finally{await target.close()}
await fs.writeFile('LICENSES.txt',notices+'\n');
console.log('Built '+out+' ('+(100*(await fs.stat(out)).size/1048576|0)/100+' MiB, '+(packed?'external pack':'fully embedded')+')');
