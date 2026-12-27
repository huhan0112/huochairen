import {realmLabel} from './chronicle/realms.js';
import {injuryName} from './scroll-record.js';

// Use a modal in the top layer so an active fight, bag or growth card cannot
// also consume the keystroke that confirms a storage operation.
export function decision(title,body,actions,{locked=false}={}){
  const d=document.createElement('dialog');
  d.className='scroll-decision';d.setAttribute('aria-label',title);
  const head=document.createElement('h2'),text=document.createElement('p'),nav=document.createElement('nav');
  head.textContent=title;text.textContent=body;
  d.append(head,text,nav);
  const done=fn=>{d.close();d.remove();fn?.()};
  for(const [label,fn,style] of actions){
    const b=document.createElement('button');b.textContent=label;b.className=style||'';
    b.onclick=()=>done(fn);nav.append(b);
  }
  d.oncancel=e=>{e.preventDefault();if(!locked)done()};
  d.onkeydown=e=>{e.stopPropagation();if(e.repeat)e.preventDefault()};
  d.onkeyup=e=>e.stopPropagation();
  document.body.append(d);d.showModal();nav.firstElementChild.focus();
}
export const duration=n=>[Math.floor(n/3600),Math.floor(n/60)%60,Math.floor(n)%60].map(i=>String(i).padStart(2,'0')).join(':');
export function lifeText(name,d){
  return name+'　·　绝命画卷已终\n'+(d.brief?'仅存终局与死因':d.zone+'　·　'+realmLabel(d.level,d.world)+'　·　讨敌 '+d.kills+
    '\n游历 '+duration(d.elapsed)+'　·　'+(d.ranks.length?'已突破 '+d.ranks.map(n=>realmLabel(n+1)).join(' / '):'尚未突破'))+
    '\n最后一击　'+injuryName(d.cause)+'\n'+new Date(d.updated).toLocaleString('zh-CN');
}
export function download(name,raw){
  const a=document.createElement('a');
  a.download='画中行-'+name+'-'+new Date().toISOString().slice(0,10)+'.json';
  a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
