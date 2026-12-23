// Rebuild the isolated, offline design preview. No player data or game files are written.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root=new URL('./',import.meta.url);
const read=name=>readFile(new URL(name,root),'utf8');
const [page,style,notices]=await Promise.all(['原型.html','原型.css','../LICENSES.txt'].map(read));
const result=await build({absWorkingDir:fileURLToPath(root),entryPoints:['原型.js'],format:'iife',bundle:true,
  write:false,charset:'utf8',minify:true,logLevel:'warning',target:'es2020',legalComments:'none',
  loader:{'.png':'dataurl','.woff2':'dataurl'},treeShaking:true});
const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const html=page.replace('/*STYLE*/',()=>style).replace('/*APP*/',()=>js)
  .replace('</body>',()=>'<!-- '+notices.replaceAll('--','- -')+' -->\n</body>');
const out=new URL('画中行·丹枫与行囊.html',root);
await writeFile(out,html);
console.log(fileURLToPath(out),Math.round(Buffer.byteLength(html)/1048576*10)/10+' MiB');
