// This study deliberately has no entry in the regular game or its preview menu.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {resolve,dirname,basename,relative,isAbsolute,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'../../..');
const art=resolve(root,'art'),scene=resolve(art,'jianghu'),dest=resolve(root,'dist','study');
const read=name=>readFile(resolve(dir,name),'utf8');
const atlas=async type=>JSON.parse(await readFile(resolve(scene,type,type+'.json'),'utf8'));
const frames={},pics={land:resolve(dir,'river.png'),garden:resolve(art,'garden.png'),
  people:resolve(scene,'characters/textures/01-行脚商人.png')};
for(const [i,kit] of ['journey','spirit','engine'].entries())pics['kit'+i]=resolve(art,kit+'-kit.png');
const manifest={
  actors:{'merchant-1':'searching','merchant-2':'receive','merchant-3':'bow','folk-2':'accuse'},
  items:{'item-5':'pouch'},
  ui:{paper:'paper',red:'red',jade:'jade'},
  events:{cart_broken:'cart_broken',cart_wheel:'cart_wheel',cargo_bags:'cargo_bags'}
};
for(const [type,list] of Object.entries(manifest)){
  const data=await atlas(type);
  for(const [key,id] of Object.entries(list)){
    const f=data.frames.find(x=>x.id===key);
    if(!f)throw Error('缺少图集帧 '+type+'/'+key);
    const file=f.texture||data.textures[f.textureId].file,name=type+basename(file,'.png');
    pics[name]=resolve(scene,type,file);frames[id]=[name,...f.rect];
  }
}
frames.standing=['people',...(await atlas('characters')).characters[0].frames[0].rect];
frames.grass=['garden',0,430,407,355];frames.plume=['garden',410,422,429,368];
// Resolve the study's imports within this checkout, including its installed
// packages. Parent directories may be inaccessible on managed desktops.
const localSources={name:'study-sources',setup(b){
  b.onResolve({filter:/.*/},async ({path,kind,importer})=>{
    const file=kind==='entry-point'?path:path.startsWith('.')?resolve(dirname(importer),path):fileURLToPath(import.meta.resolve(path));
    const absolute=await realpath(file),rel=relative(root,absolute);
    if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep))throw Error('源文件超出项目目录');
    return {path:absolute,namespace:'study'};
  });
  b.onLoad({filter:/.*/,namespace:'study'},async ({path})=>{
    const loader=b.initialOptions.loader[extname(path)]||'js';
    return {contents:loader==='empty'?'':await readFile(path),loader};
  });
}};
const {outputFiles}=await build({absWorkingDir:root,plugins:[localSources],entryPoints:[resolve(dir,'entry.js')],bundle:true,write:false,
  target:'es2020',format:'iife',globalName:'Riverside',minify:true,
  loader:{'.png':'empty','.woff2':'empty','.css':'empty','.html':'empty'}});
const images={};
for(const [id,file] of Object.entries(pics))images[id]='data:image/png;base64,'+await readFile(file,'base64');
const font=await readFile(resolve(art,'brush.woff2'),'base64');
const browser=await read('browser.js'),template=await read('index.html');
const html=template.replace('__FONT__',()=>font)
  .replace('/*SCENE*/',()=>outputFiles[0].text.replaceAll('</script','<\\/script'))
  .replace('/*BROWSER*/',()=>browser).replace('__PICTURES__',()=>JSON.stringify(images))
  .replace('__FRAMES__',()=>JSON.stringify(frames));
await mkdir(dest,{recursive:true});
const file=resolve(dest,'Riverside.html');await writeFile(file,html);console.log(file);
