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
export const localBuild=options=>esbuild({...options,plugins:[...(options.plugins||[]),sources]});
export const build=process.env.INK_LOCAL_SOURCES==='1'?localBuild:esbuild;
