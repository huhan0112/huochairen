// node src/realms/yan/build.mjs [destination.html]
import {build} from '../../../scripts/bundle.mjs';
import {stageCss} from '../stage-css.mjs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const base=dirname(fileURLToPath(import.meta.url)),root=resolve(base,'../../..');
const file=resolve(process.argv[2]||resolve(root,'dist/Yan.html'));
const {outputFiles}=await build({entryPoints:[resolve(base,'main.js')],write:false,bundle:true,format:'iife',minify:true,
  loader:{'.png':'dataurl'},target:'es2020',legalComments:'none'});
const template=await readFile(resolve(base,'index.html'),'utf8');
const font=(await readFile(resolve(root,'art/brush.woff2'))).toString('base64');
const html=template.replace(/<style>[\s\S]*?<\/style>/,stageCss)
  .replace('__FONT__',font).replace('__SCRIPT__',()=>outputFiles[0].text.replaceAll('</script','<\\/script'));
await mkdir(dirname(file),{recursive:true});
await writeFile(file,html);
console.log(file,(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB');
