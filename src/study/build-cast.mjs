import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,relative,resolve} from 'node:path';
import {artBook} from '../../scripts/field-art.mjs';

const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'../..');
const ref='e7c213602af6a03c2dc8be88b76b6bf6f48b5acc';
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']});
let history=true;
try{git('cat-file','-e',ref+'^{commit}')}catch{history=false}
const original={name:'previous-walk',setup(b){
  b.onLoad({filter:/[\\/](enemy-rig|actors|combat|mountain|tide-stage)\.js$/},({path})=>{
    const name=relative(root,path).replaceAll('\\','/');
    const source=git('show',ref+':'+name);
    return {contents:source+(name==='src/tide-stage.js'?'\nexport {keeper};':'')};
  });
}};
async function bundle(globalName,contents,plugins=[]){
  const r=await build({absWorkingDir:root,stdin:{contents,resolveDir:dir},bundle:true,
    globalName,plugins,write:false,format:'iife',minify:true,target:'es2020',
    loader:{'.png':'empty','.jpg':'empty'},legalComments:'none'});
  return r.outputFiles[0].text.replaceAll('</script','<\\/script');
}
const past=history?await bundle('Before',`
  export {mountFighter,animateFighter} from '../realms/enemy-rig.js';
  export {actor} from '../realms/actors.js';
  export {keeper} from '../tide-stage.js';
  export {mountainApe} from '../seal/mountain.js';`,[original]):'var Before=null;';
const current=await bundle('Cast',`export * from './cast.js'`);
const book=await artBook(),frames={},images=new Map(),urls=[];
for(const f of Object.values(book.frames)){
  const walker=f.sheet==='characters'&&!['hermit','wounded'].includes(f.actor)
    &&['stride','idle'].includes(f.state);
  if(!(walker||f.sheet==='combat'&&f.id.endsWith('_ready')))continue;
  if(!images.has(f.image)){
    images.set(f.image,urls.length);
    urls.push('data:image/png;base64,'+book.textures[f.image].src.toString('base64'));
  }
  frames[f.id]={...f,image:images.get(f.image)};
}
const ape='data:image/png;base64,'+(await readFile(resolve(root,'art/mandrill.png'))).toString('base64');
const data=JSON.stringify({frames,urls,ape}).replaceAll('<','\\u003c');
const font=(await readFile(resolve(root,'art/brush.woff2'))).toString('base64');
const html=(await readFile(resolve(dir,'cast.html'),'utf8')).replace('__BRUSH__',font)
  .replace('__DATA__',()=>`const INK_JIANGHU=${data};`).replace('__CODE__',()=>past+'\n'+current);
const dest=resolve(process.argv[2]||resolve(root,'dist/preview-gait/群像步态.html'));
await mkdir(dirname(dest),{recursive:true});await writeFile(dest,html);
console.log(dest,history?'原版和新版':'仅新版');
