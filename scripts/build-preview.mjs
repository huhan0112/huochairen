// Build every offline entry from the same checkout without replacing stable files.
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const dest=join(root,'dist','preview-integration');
const out=name=>join(dest,name+'.html');
const run=(...args)=>execFileSync(process.execPath,args,{cwd:root,stdio:'inherit'});
await mkdir(dest,{recursive:true});
run('build.mjs',out('Inkbound'),'--preview');
run('build.mjs',out('Practice'),'--practice');
run('设计提案/守印/构建.mjs',out('MapleSeal'));
run('src/realms/build.mjs',out('RealmDuo'),out('YanBoss'));
run('src/realms/yan/build.mjs',out('Yan'));
run('src/study/bamboo/build.mjs',out('Bamboo'));
run('src/study/bamboo/duel.mjs',out('BambooDuel'));

const {version}=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const embed=async file=>(await readFile(join(root,'art',file))).toString('base64');
const page=await readFile(join(root,'scripts','preview.html'),'utf8');
await writeFile(out('index'),page.replace('__VERSION__',version)
  .replace('__BRUSH__',await embed('brush.woff2')).replace('__CLOUDS__',await embed('seal-clouds.png')));
console.log(out('index'));
