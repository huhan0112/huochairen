import {build as esbuild} from 'esbuild';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,dirname,relative,isAbsolute,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

// Some managed desktops allow the checkout but deny listing its ancestors.
// Resolve explicit source files and the locked browser packages inside it.
const root=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const sources={name:'project-sources',setup(b){
  b.onResolve({filter:/.*/},async ({path,kind,resolveDir})=>{
    let file;
    if(kind==='entry-point'||path.startsWith('.')||isAbsolute(path)){
      file=resolve(resolveDir||b.initialOptions.absWorkingDir||process.cwd(),path);
    }else{
      if(!/^[a-z0-9-]+$/.test(path))throw Error('Unsupported package import: '+path);
      const base=resolve(root,'node_modules',path);
      const pkg=JSON.parse(await readFile(resolve(base,'package.json'),'utf8'));
      file=resolve(base,pkg.module||pkg.main||'index.js');
    }
    const absolute=await realpath(file),rel=relative(root,absolute);
    if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep))throw Error('源文件超出项目目录');
    return {path:absolute,namespace:'project'};
  });
  b.onLoad({filter:/.*/,namespace:'project'},async ({path})=>{
    const loader=b.initialOptions.loader?.[extname(path)]||(extname(path)==='.json'?'json':'js');
    return {contents:loader==='empty'?'':await readFile(path),loader,resolveDir:dirname(path)};
  });
}};
// Resolve the portable catalogue at build time. esbuild's PNG loader still
// chooses data URLs or files, including under the restricted local resolver.
export const realmArt={name:'realm-art',setup(b){
  b.onResolve({filter:/^realm-art:(all|wind-portrait)$/},({path})=>({path,namespace:'realm-art'}));
  b.onLoad({filter:/.*/,namespace:'realm-art'},async({path})=>{
    const file=resolve(root,'art/portable/realm-visuals.json');
    const {books,relics}=JSON.parse(await readFile(file,'utf8'));
    const imports=[];
    function asset(src){
      const id='png'+imports.length;
      imports.push('import '+id+' from '+JSON.stringify('./'+src)+';');
      return id;
    }
    const book=([id,v])=>JSON.stringify(id)+':{portrait:'+asset(v.portrait)+',road:'+asset(v.road)+
      ',backgrounds:['+v.backgrounds.map(asset).join(',')+']}';
    const value=path==='realm-art:wind-portrait'?asset(books.wind.portrait):
      '{books:{'+Object.entries(books).map(book).join(',')+'},relics:'+asset(relics)+'}';
    return {contents:imports.join('\n')+'\nexport default '+value,resolveDir:root,watchFiles:[file]};
  });
}};
export const localBuild=options=>esbuild({...options,plugins:[realmArt,...(options.plugins||[]),sources]});
export const build=process.env.INK_LOCAL_SOURCES==='1'?localBuild:options=>esbuild({...options,plugins:[realmArt,...(options.plugins||[])]});
