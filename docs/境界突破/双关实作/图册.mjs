import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {books} from '../../../src/realms/scrolls.js';

const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../..');
const file=resolve(process.argv[2]||resolve(root,'dist/RealmDuo-Design.html'));
const md=await readFile(resolve(here,'README.md'),'utf8');
async function embed(name,type='image/png'){
  return 'data:'+type+';base64,'+(await readFile(resolve(root,name))).toString('base64');
}
const intro=md.slice(md.indexOf('## 如何体验'),md.indexOf('## 一、'));
const body=md.slice(md.indexOf('## 一、')).split(/^## /m).slice(1);
const inline=s=>s.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\x60(.+?)\x60/g,'<code>$1</code>');
function typeset(text){
  let table=false,s='';
  for(const line of text.trim().split('\n')){
    if(line.startsWith('|')){
      if(line.includes('---'))continue;
      if(!table)s+='<table>';
      const tag=table?'td':'th';
      s+='<tr>'+line.split('|').slice(1,-1).map(v=>'<'+tag+'>'+inline(v.trim())+'</'+tag+'>').join('')+'</tr>';table=true;continue;
    }
    if(table){s+='</table>';table=false}
    if(line.startsWith('[')||!line.trim())continue;
    if(line.startsWith('> '))s+='<blockquote>'+line.slice(2)+'</blockquote>';
    else if(line.startsWith('## '))s+='<h3>'+line.slice(3)+'</h3>';
    else if(line.startsWith('- '))s+='<p class="bullet">'+inline(line.slice(2))+'</p>';
    else s+='<p>'+inline(line)+'</p>';
  }
  return s+(table?'</table>':'');
}
const css=`
@font-face{font-family:brush;src:url(${await embed('art/brush.woff2','font/woff2')})}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:86px}
body{margin:0;color:#223934;background:#e8e1d2;font:19px/1.78 KaiTi,STKaiti,serif}
nav{background:#192f2e;color:#fff5d9;position:sticky;top:0;z-index:5}
nav div{max-width:1240px;display:flex;align-items:center;gap:30px;padding:12px 4%;margin:auto}
nav strong{font:30px brush,KaiTi;margin-right:auto;letter-spacing:3px}nav a{color:inherit;text-decoration:none}nav a:hover{color:#ffca7b}
article{max-width:1240px;margin:auto;background:#fcf7ea;box-shadow:0 0 80px #3b210e1f}
header{position:relative}img{display:block;width:100%;cursor:zoom-in}
header img{height:clamp(360px,42vw,545px);object-fit:cover;object-position:center 58%}
header div{position:absolute;top:0;left:0;width:100%;padding:4% 6%;height:52%;pointer-events:none;background:radial-gradient(ellipse at left top,#f7f0deed,transparent 67%);letter-spacing:.22em}
#forge header div{background:radial-gradient(ellipse at left top,#241710dd,transparent 71%);color:#fff3d8}
h1,h2,h3,p,figure,blockquote{margin:0}
h1{font:clamp(56px,6vw,86px)/1.3 brush,KaiTi;letter-spacing:.14em}
section{padding:34px 7.5% 54px}
h2{font:40px/1.5 brush,KaiTi;margin-bottom:20px;letter-spacing:.1em}
h3{font-weight:normal;font-size:29px;letter-spacing:.07em;margin:28px 0 15px;padding-bottom:7px;border-bottom:1px solid #bbac90}
p{margin:10px 0}p.bullet{padding-left:1.25em;position:relative}.bullet:before{content:"◆";font-size:11px;color:#ac4d2c;position:absolute;left:0;top:8px}
b{color:#942e1b}blockquote{color:#a23c27;font-size:23px;letter-spacing:.1em;margin:20px 0}
.stages{display:grid;grid-template-columns:repeat(3,1fr);gap:2%;margin:26px 0}
figcaption{border-bottom:1px solid #cdbfa5;display:flex;align-items:center;gap:12px;padding:.5em 0}
figcaption span{font-size:21px}figcaption b{font-size:16px;font-weight:normal;display:block}
.relic{width:56px;height:56px;background-image:url(${await embed('docs/境界突破/双关提案/art/relics.png')});background-size:300% 200%;mix-blend-mode:multiply}
table{border-collapse:collapse;margin:22px 0;width:100%;font-size:17px;line-height:1.65}
td,th{padding:12px 15px;vertical-align:top;border:1px solid #c5b695;text-align:left}th{background:#243e38;color:#fff4d9;font-weight:normal}td:first-child{width:19%;color:#863121}tr:nth-child(odd){background:#f1e9d9}
code{font-size:14px}#rules{border-top:4px double #b9a88a;background:#f4ecdb}#rules h2{margin-top:20px}
dialog{border:none;background:#12201f;padding:6px;color:white;max-width:96vw}dialog img{width:auto;max-width:94vw;max-height:90vh;cursor:zoom-out}dialog::backdrop{background:#081718e3}
@media print{nav{display:none}body{font-size:15px}header{break-before:page}table,figure,h3{break-inside:avoid}article{box-shadow:none}section{padding:20px 5%}}
`;
let html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>画中行 · 破境双卷设计册</title><style>${css}</style><nav><div><strong>画中行 · 破境双卷</strong><a href="#wind">廿级　断风崖</a><a href="#forge">卅级　烬炉关</a><a href="#rules">演出与试打</a></div></nav><article>`;
for(const [i,b] of books.entries()){
  const src=tag=>embed('src/realms/art/'+b.id+'-'+tag+'.png');
  const [preface,...all]=body[i].split(/^### /m);
  const overview=preface.split('\n').slice(1).join('\n');
  html+=`<div id="${b.id}"><header><img alt="${b.boss}披甲对决" src="${await src('armored')}"><div>第 ${i?'二':'一'} 卷　 /　${b.level} 级　${b.realm}境<h1>${b.name}</h1></div></header><section>${typeset(overview)}<div class="stages">`;
  for(const [n,r] of b.rooms.entries()){
    const stage=[['range','pass','stage'],['coal','sluice','stage']][i][n];
    html+=`<figure><img alt="${r[0]}" src="${await src(stage)}"><figcaption><i class="relic" style="background-position:${n*50}% ${i*100}%"></i><span>${r[0]}<b>${r[1]} × ${r[2]}</b></span></figcaption></figure>`;
  }
  html+='</div>';
  for(const s of all){
    const [title,...lines]=s.split('\n');html+='<h3>'+title+'</h3>'+typeset(lines.join('\n'));
  }
  html+='</section></div>';
}
html+='<section id="rules">';
for(const s of body.slice(2)){
  const [title,...lines]=s.split('\n');html+='<h2>'+title+'</h2>'+typeset(lines.join('\n'));
}
html+=typeset(intro)+'</section></article><dialog><img alt="原画大图"></dialog><script>const d=document.querySelector("dialog");document.querySelectorAll("article img").forEach(m=>m.onclick=()=>{d.firstChild.src=m.src;d.firstChild.alt=m.alt;d.showModal()});d.onclick=()=>d.close()</script></html>';
await mkdir(dirname(file),{recursive:true});await writeFile(file,html);
console.log(file);
