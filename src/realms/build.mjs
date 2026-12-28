// node src/realms/build.mjs [destination.html [boss.html]] — fully offline, no game save access.
import {build} from '../../scripts/bundle.mjs';
import {stageCss} from './stage-css.mjs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const base=dirname(fileURLToPath(import.meta.url)),root=resolve(base,'../..');
const file=resolve(process.argv[2]||resolve(root,'dist/RealmDuo.html'));
const bundle=await build({entryPoints:[resolve(base,'main.js')],write:false,bundle:true,format:'iife',minify:true,loader:{'.png':'dataurl'},target:'es2020',legalComments:'none'});
const url=async(p,mime='image/png')=>'data:'+mime+';base64,'+(await readFile(p)).toString('base64');
const visuals=JSON.parse(await readFile(resolve(root,'art/portable/realm-visuals.json'),'utf8'));
const assets={};
for(const [id,{portrait,road,backgrounds}] of Object.entries(visuals.books)){
  const embed=path=>url(resolve(root,path));
  assets[id]={portrait:await embed(portrait),road:await embed(road),backgrounds:await Promise.all(backgrounds.map(embed))};
}
const css=stageCss(await readFile(resolve(base,'style.css'),'utf8'));
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>画中行 · 破境双卷</title><style>@font-face{font-family:brush;src:url('+await url(resolve(root,'art/brush.woff2'),'font/woff2')+')} .relic{background-image:url('+await url(resolve(root,visuals.relics))+')}'+css+
  '</style></head><body><main><div id="view"></div><div id="panel"></div></main><script>const artbook='+JSON.stringify(assets)+';'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script></body></html>';
await mkdir(dirname(file),{recursive:true});await writeFile(file,html);
if(!process.argv[2]||process.argv[3]){
  const boss=resolve(process.argv[3]||resolve(root,'dist/YanBoss.html'));
  await mkdir(dirname(boss),{recursive:true});
  await writeFile(boss,html.replace('<body>','<body data-start="yan">').replace('画中行 · 破境双卷','画中行 · 断风崖 · 燕回'));
  console.log(boss);
}
console.log(file,Math.round(Buffer.byteLength(html)/1048576)+' MiB');
