// Offline rehearsal. Share the stage with the game, keep simulated outcomes here.
import {localBuild} from '../../../scripts/bundle.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {portraits} from '../../jianghu/hero-portrait.js';
import {roadFrames,reeds} from '../../jianghu/dialogue/frames.js';
import {artBook} from '../../../scripts/field-art.mjs';
const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'../../..');
const art=resolve(root,'art'),scene=resolve(art,'jianghu'),dest=resolve(root,'dist','study');
const read=name=>readFile(resolve(dir,name),'utf8');
const frames={...reeds},pics={land:resolve(scene,'portraits/river.png'),garden:resolve(art,'garden.png')};
for(const [pose,{file}] of Object.entries(portraits))pics['hero_'+pose]=resolve(scene,'portraits/hero',file);
const book=await artBook();
for(const [id,key] of Object.entries(roadFrames)){
  const f=book.frames[key];
  if(!f)throw Error('缺少图集帧 '+key);
  const name='sheet'+f.image;
  pics[name]=resolve(scene,book.textures[f.image].path);frames[id]=[name,...f.rect];
}
const {outputFiles}=await localBuild({absWorkingDir:root,entryPoints:[resolve(dir,'entry.js')],bundle:true,write:false,
  target:'es2020',format:'iife',globalName:'Riverside',minify:true,
  loader:{'.png':'empty','.woff2':'empty','.css':'empty','.html':'empty'}});
const images={};
for(const [id,file] of Object.entries(pics))images[id]='data:image/png;base64,'+await readFile(file,'base64');
const font=await readFile(resolve(art,'brush.woff2'),'base64');
const browser=await read('browser.js'),template=await read('index.html');
const html=template.replace('__FONT__',()=>font)
  .replace('/*DIALOGUE_STYLE*/',(await read('../../jianghu/dialogue/screen.css')).replace(':host{','body{'))
  .replace('<!--DIALOGUE_HTML-->',await read('../../jianghu/dialogue/screen.html'))
  .replace('/*SCENE*/',()=>outputFiles[0].text.replaceAll('</script','<\\/script'))
  .replace('/*BROWSER*/',()=>browser).replace('__PICTURES__',()=>JSON.stringify(images))
  .replace('__FRAMES__',()=>JSON.stringify(frames));
await mkdir(dest,{recursive:true});
const file=resolve(dest,'Riverside.html');await writeFile(file,html);console.log(file);
