import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {build} from '../../scripts/bundle.mjs';
const root=new URL('./',import.meta.url);
const read=name=>readFile(new URL(name,root),'utf8');
const [page,style,notices]=await Promise.all(['../../src/seal/screen.html','../../src/seal/screen.css','../../LICENSES.txt'].map(read));
const result=await build({absWorkingDir:fileURLToPath(root),entryPoints:['守印.js'],format:'iife',bundle:true,
  write:false,charset:'utf8',minify:true,logLevel:'warning',target:'es2020',legalComments:'none',
  loader:{'.png':'dataurl','.woff2':'dataurl'},treeShaking:true});
const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const {version}=JSON.parse(await read('../../package.json'));
const html=page.replace('<head>','<head><meta name="application-version" content="'+version+'">')
  .replace('</title>',(version.includes('-')?' · '+version:'')+'</title>')
  .replace('/*STYLE*/',()=>style).replace('/*APP*/',()=>js)
  .replace('</body>',()=>'<!-- '+notices.replaceAll('--','- -')+' -->\n</body>');
const out=process.argv[2]?pathToFileURL(resolve(process.argv[2])):new URL('../画中行·丹枫谷守印.html',root);
await mkdir(new URL('.',out),{recursive:true});
await writeFile(out,html);
console.log(fileURLToPath(out),Math.round(Buffer.byteLength(html)/1048576*10)/10+' MiB');
