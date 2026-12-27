import {build} from '../../../scripts/bundle.mjs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const base=dirname(fileURLToPath(import.meta.url)),root=resolve(base,'../../..');
const out=resolve(process.argv[2]||resolve(root,'dist/Bamboo.html'));
const {outputFiles}=await build({entryPoints:[resolve(base,'study.js')],write:false,bundle:true,
  format:'iife',target:'es2020',minify:true,loader:{'.png':'empty','.jpg':'dataurl'}});
const page=await readFile(resolve(base,'study.html'),'utf8');
const font=await readFile(resolve(root,'art/brush.woff2'),'base64');
const license=await readFile(resolve(root,'art/OFL.txt'),'utf8');
await mkdir(dirname(out),{recursive:true});
await writeFile(out,page.replace('__FONT__',font).replace('__JS__',()=>outputFiles[0].text.replaceAll('</script','<\\/script'))+
  `\n<!-- Ma Shan Zheng\n${license.replaceAll('--','- -')}\n-->`);
console.log('Built',out);
