// Build the revised figure, plus its pre-edit counterpart when Git history
// is present. A source-only checkout can still build the current figure.
import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'../..');
const before='e7c213602af6a03c2dc8be88b76b6bf6f48b5acc';
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
// Read the old rig and its rendering dependencies once. Only these files
// differ for this study. All other modules come from the current checkout.
const baselineFiles=new Set(['game.js','motion.js','rig.js','proportions.js','swordsman.js','travel-draw.js']);
const original={name:'original-hero',setup(b){
  b.onLoad({filter:/[\\/]src[\\/].*\.js$/},({path})=>{
    const name=relative(root,path).replaceAll('\\','/');
    if(name==='src/gait.js')return {contents:'export const strideSpan=()=>144;'};
    if(!name.startsWith('src/')||!baselineFiles.has(name.slice(4)))return;
    return {contents:git('show',before+':'+name),loader:'js'};
  });
}};
let compare=true;
try{git('cat-file','-e',before+'^{commit}')}catch{compare=false}
async function bundle(name,entry,plugins=[]){
  const {outputFiles}=await build({absWorkingDir:root,entryPoints:[resolve(dir,entry)],
    bundle:true,write:false,format:'iife',globalName:name,plugins,minify:true,target:'es2020',
    loader:{'.png':'empty','.jpg':'empty'},legalComments:'none'});
  return outputFiles[0].text.replaceAll('</script','<\\/script');
}
const parts=[compare?await bundle('Original','actor.js',[original]):'var Original=null;',
  await bundle('Revised','actor.js'),await bundle('Study','stage.js')];
const template=await readFile(resolve(dir,'index.html'),'utf8');
const font=(await readFile(resolve(root,'art/brush.woff2'))).toString('base64');
const html=template.replace('__BRUSH__',font).replace('__BUNDLES__',()=>parts.join('\n'));
const dest=resolve(process.argv[2]||resolve(root,'dist/preview-gait/步态对照.html'));
await mkdir(dirname(dest),{recursive:true});await writeFile(dest,html);
console.log(dest,compare?'新旧主角同屏':'仅新版，未找到旧提交');
