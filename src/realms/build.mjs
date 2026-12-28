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
const css='@font-face{font-family:brush;src:url('+await url(resolve(root,'art/brush.woff2'),'font/woff2')+')}'+
  stageCss(await readFile(resolve(base,'style.css'),'utf8'));
const js=bundle.outputFiles[0].text;
function page(yan,shared){
  const title=yan?'画中行 · 断风崖 · 燕回':'画中行 · 破境双卷';
  const style=shared?'<link rel="stylesheet" href="realm.css">':'<style>'+css+'</style>';
  const code=shared?'<script src="realm.js"></script>':'<script>'+js.replaceAll('</script','<\\/script')+'</script>';
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title>'+style+
    '</head><body'+(yan?' data-start="yan"':'')+'><main><div id="view"></div><div id="panel"></div></main>'+code+'</body></html>';
}
async function emit(target,text){
  await mkdir(dirname(target),{recursive:true});await writeFile(target,text);
  console.log(target,Buffer.byteLength(text),'bytes');return Buffer.byteLength(text);
}
const shared=process.argv[2]==='--shared';
if(shared){
  const dir=resolve(root,'dist/realm-shared');
  const files={'realm.js':js,'realm.css':css,'RealmDuo.html':page(false,true),'YanBoss.html':page(true,true)};
  let bytes=0;
  for(const [name,data] of Object.entries(files))bytes+=await emit(resolve(dir,name),data);
  console.log('Shared:',Object.keys(files).length,'files',bytes,'bytes');
}else{
  await emit(file,page(false,false));
  if(!process.argv[2]||process.argv[3])await emit(resolve(process.argv[3]||resolve(root,'dist/YanBoss.html')),page(true,false));
}
