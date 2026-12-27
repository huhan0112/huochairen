// node src/study/bamboo/duel.mjs [destination.html]
import {build} from '../../../scripts/bundle.mjs';
import {artBook,embedBook} from '../../../scripts/field-art.mjs';
import {readFile,mkdir,open,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';

const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../..');
const out=resolve(process.argv[2]||resolve(root,'dist/BambooDuel.html'));
const [{outputFiles},atlas,notices]=await Promise.all([
  build({absWorkingDir:root,entryPoints:[resolve(here,'duel.js')],bundle:true,write:false,format:'iife',
    target:'es2020',minify:true,legalComments:'none',charset:'utf8',
    loader:{'.png':'dataurl','.jpg':'dataurl','.woff2':'dataurl','.css':'text','.html':'text'}}),
  artBook(),readFile(resolve(root,'LICENSES.txt'),'utf8')
]);

// Keep the original atlas bounds and pivots. An offline duel only needs the
// two bamboo sites, their scenery, combatants, rank marks and effects.
const frames={},textures=[],remap=new Map();
for(const f of Object.values(atlas.frames)){
  if(!/^(?:guard_bamboo_|bamboo[_-]|wanderer_|disciple_|rank-|rise-|barrier_broken_|chest-[34]-closed$)/.test(f.id))continue;
  if(!remap.has(f.image)){
    remap.set(f.image,textures.length);textures.push(atlas.textures[f.image]);
  }
  frames[f.id]={...f,image:remap.get(f.image)};
}
const head=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>画中行 · 青竹剑客试剑</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#eae5d5;color:#1f3932;font-family:KaiTi,STKaiti,SimSun,serif;overflow:hidden}
[hidden]{display:none!important}
#hall{position:fixed;inset:0;isolation:isolate;user-select:none;display:flex;align-items:center;font-size:clamp(13px,min(1.38vw,2.45vh),32px)}
#mural,#hall:before{position:absolute;inset:0;width:100%;height:100%;z-index:-1}
#mural{object-fit:cover;object-position:62% 46%;z-index:-2}
#hall:before{content:'';background:linear-gradient(93deg,#f6efdeaf 1%,#f5efdf97 27%,#f7f0dd00 50%),linear-gradient(0deg,#122a28bc,transparent 10%)}
#leaf{width:21.8em;margin-left:7.05vw;transform:translateY(-2.3vh)}
header,.option,.choices,.options,footer,h1{display:flex;align-items:center}
header{font-size:1em;letter-spacing:.28em;gap:1em;margin-bottom:1.26em;color:#385349}
header b{font:normal 1.68em/1 BambooInk,KaiTi,serif;letter-spacing:.14em}
header i{width:2.8em;height:1px;background:#9b855b}
h1{font:normal 4.18em/1.12 BambooInk,STXingkai,KaiTi,serif;letter-spacing:.086em;margin:0 0 .46em -.04em;color:#182f29}
h1 small{font:normal .238em/1.25 KaiTi,serif;writing-mode:vertical-rl;color:#fcf3df;background:#a43322;padding:.26em .17em;letter-spacing:.12em;outline:1px solid #a43322;outline-offset:2px;margin-left:.44em;transform:rotate(3deg)}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0;letter-spacing:.08em}
button:focus-visible{outline:2px solid #ac381e;outline-offset:4px}
button:disabled{cursor:wait}
.option{gap:.9em;margin:.8em 0}
.option>span{color:#63563f;letter-spacing:.25em}
.choices{gap:.55em;flex:1}
.choices button{position:relative;flex:1;padding:.52em .15em .58em;border:1px solid #8e886b9e;color:#3a4739;background:#faf6e962}
.choices button:hover{background:#f9f4e1c9}
.choices button[aria-pressed=true]{color:#fffae7;background:#2e574c;border-color:#2e574c;box-shadow:inset 0 0 0 2px #2e574c,inset 0 0 0 3px #d7c89883}
#match{font-size:.95em;line-height:1.55;margin:1.02em 0 .78em;letter-spacing:.04em;color:#384b3e}
#start{display:flex;justify-content:center;align-items:center;position:relative;background:#a33823;color:#fffaeb;font:1.53em/1.23 BambooInk,KaiTi,serif;padding:.46em .3em;letter-spacing:.31em;width:100%;box-shadow:inset 0 0 0 3px #a33823,inset 0 0 0 4px #f3d198ac,0 .1em .3em #442a191c}
#start:enabled:hover{background:#8d2b18}
#start:disabled{opacity:.67}
#start kbd{position:absolute;right:1.1em;top:50%;transform:translateY(-50%);font:.52em Georgia,serif;letter-spacing:.03em;color:#f1d6ae}
.options{gap:1.56em;font-size:.93em;margin-top:1em;color:#304c42}
.options button{padding:.17em 0;display:flex;align-items:center;gap:.53em}
.options button:before{content:'';width:.65em;height:.65em;transform:rotate(45deg);border:1px solid #496456;background:#f7f1e2}
.options button[aria-pressed=true]:before{background:#336151;box-shadow:inset 0 0 0 2px #f6f0de}
.options kbd{font:.86em Georgia;color:#64523c}
#note{font-size:.86em;line-height:1.5;margin:.88em 0 0;color:#524e3f}
footer{position:absolute;left:0;right:0;bottom:0;min-height:7.4vh;justify-content:center;gap:1.64em;font-size:.89em;letter-spacing:.04em;color:#fffbe9;background:linear-gradient(0deg,#10281fc4,#132d25a8);border-top:1px solid #ebd5a25c;text-shadow:0 1px 3px #152e26}
footer kbd{font:1em Georgia,KaiTi,serif;color:#f0d299;margin-right:.4em}
@media(max-aspect-ratio:3/2){
  #hall{font-size:1.63vw}
  #leaf{margin-left:5.4vw}
  #mural{object-position:54% 50%}
  #hall:before{background:linear-gradient(92deg,#f6efdee6 15%,#f5efdfb5 34%,transparent 55%)}
  footer{gap:1.2em}
}
@media(max-aspect-ratio:1/1){
  #hall{font-size:min(3.25vw,1.85vh);align-items:flex-end}
  #leaf{margin:0 auto 12vh;transform:none}
  #mural{object-position:80% top}
  #hall:before{background:linear-gradient(0deg,#f6efde 22%,#f5efdfda 58%,transparent 89%)}
  footer{flex-wrap:wrap;gap:.55em 1em;padding:.75em 2em}
}
</style>
</head><body>
<main id="hall">
  <img id="mural" alt="" draggable="false">
  <section id="leaf" aria-labelledby="name">
    <header><b>画中行</b><i></i>五地守护</header>
    <h1 id="name">青竹剑客<small>试剑</small></h1>
    <div class="option"><span>据点</span><div class="choices" role="group" aria-label="据点" id="sites"></div></div>
    <div class="option"><span>阶位</span><div class="choices" role="group" aria-label="阶位" id="ranks"></div></div>
    <p id="match" aria-live="polite"></p>
    <button id="start" disabled>铺展画卷…</button>
    <div class="options">
      <button id="mute" aria-keyshortcuts="M">静音 <kbd>M</kbd></button>
      <button id="reduced" aria-keyshortcuts="V">弱动效 <kbd>V</kbd></button>
    </div>
    <p id="note" role="status">临时切磋，不读写画卷，不结算奖励。</p>
  </section>
  <footer aria-label="战斗操作">
    <span><kbd>WASD</kbd>移动</span><span><kbd>左键</kbd>挥剑</span><span><kbd>右键</kbd>弹反</span>
    <span><kbd>Shift</kbd>闪避</span><span><kbd>Q / E</kbd>招式</span><span><kbd>1 – 3</kbd>换剑</span>
    <span><kbd>R</kbd>服药</span><span><kbd>Esc</kbd>暂停</span>
  </footer>
</main>
<script>`;
await mkdir(dirname(out),{recursive:true});
const file=await open(out,'w');
try{
  await file.writeFile(head);
  await embedBook(file,{frames,textures});
  await file.writeFile(outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>\n<!--\n'+
    notices.replaceAll('--','- -')+'\n--></body></html>');
}finally{await file.close()}
console.log('Built '+out+' · '+((await stat(out)).size/1048576).toFixed(1)+' MiB · '+textures.length+' field sheets');
