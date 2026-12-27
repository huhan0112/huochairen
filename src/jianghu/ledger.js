import style from './ledger.css';
import {paintSprite} from './atlas.js';
import {paintLandscape} from './landscape.js';

const chapters=[
  {id:'near',name:'近处地点',empty:'附近尚无可指路的地点。',verb:'指路'},
  {id:'history',name:'江湖纪事',empty:'卷中尚无纪事。结识旅人、办完一桩事，经过便会记在这里。'},
  {id:'pages',name:'地方小景',empty:'尚未游历五地。'},
  {id:'demo',name:'江湖试游',empty:'眼下没有可前往的地点。',verb:'前往'}
];
const focus=node=>node.focus({preventScroll:true});
function paint(canvas,id){
  if(!id||!paintSprite(canvas.getContext('2d'),id,0,0,canvas.width,canvas.height))canvas.hidden=true;
}

// The owner controls the game clock, route and travel. The ledger holds only
// the highlighted row and scroll position for each chapter while it is open.
export class Ledger{
  constructor({close,track,visit}){
    this.close=close;this.track=track;this.visit=visit;
    this.host=document.createElement('section');
    this.host.id='jianghu-ledger';this.host.hidden=true;
    this.root=this.host.attachShadow({mode:'open'});
    this.root.innerHTML='<style>'+style+'</style>'+
      '<section class="book" role="dialog" aria-modal="true" aria-labelledby="ledger-title">'+
        '<canvas class="paper" width="1491" height="566" aria-hidden="true"></canvas>'+
        '<header><div><span class="seal">行记</span><h1 id="ledger-title">江湖手册</h1></div>'+
          '<nav role="tablist" aria-label="手册篇目"></nav>'+
          '<button class="close" type="button" aria-keyshortcuts="Escape L">合卷 <kbd>Esc</kbd></button></header>'+
        '<div class="summary"><span></span><strong></strong></div>'+
        '<section id="entries" role="tabpanel" tabindex="0"></section>'+
        '<footer><span><kbd>←</kbd> <kbd>→</kbd> 切换篇目</span>'+
          '<span><kbd>↑</kbd> <kbd>↓</kbd> 选行</span><span class="action"></span>'+
          '<span><kbd>L</kbd> 或 <kbd>Esc</kbd> 合卷</span></footer>'+
      '</section>';
    document.body.append(this.host);
    const q=s=>this.root.querySelector(s);
    this.nav=q('nav');this.list=q('#entries');this.exit=q('.close');this.exit.onclick=()=>this.close();
    this.summary=q('.summary span');this.count=q('.summary strong');this.command=q('.action');
    this.tabs=chapters.map(({name,id},i)=>{
      const b=document.createElement('button');b.type='button';b.id='tab-'+id;
      b.setAttribute('role','tab');b.setAttribute('aria-controls','entries');
      b.innerHTML='<canvas width="365" height="86" aria-hidden="true"></canvas><span></span>';
      b.lastElementChild.textContent=name;
      b.onclick=()=>this.open(i);
      this.nav.append(b);return b;
    });
    this.host.addEventListener('contextmenu',e=>e.preventDefault());
  }
  get active(){return !this.host.hidden}
  show({near=[],history=[],pages=[],demo=null}){
    const fresh=!this.active;
    if(fresh){
      this.previous=document.activeElement;
      this.host.hidden=false;
      paint(this.root.querySelector('.paper'),'paper');
      this.tabs.forEach(b=>paint(b.firstElementChild,'jade'));
      this.cursor=chapters.map(()=>0);this.cursor[0]=Math.max(0,near.findIndex(v=>v.selected));
      this.scroll=chapters.map(()=>0);
    }
    this.data=[near,history,pages,demo];
    this.pages=demo?4:3;this.tabs[3].hidden=!demo;
    this.open(fresh||this.page>=this.pages?0:this.page,fresh);
  }
  open(i,fresh=false){
    if(!this.active||!this.data[i])return;
    if(!fresh)this.scroll[this.page]=this.list.scrollTop;
    this.page=i;
    const {id,empty,verb}=chapters[i],items=this.data[i];
    this.tabs.forEach((b,n)=>{b.setAttribute('aria-selected',String(i===n));b.tabIndex=i===n?0:-1});
    this.list.setAttribute('aria-labelledby',this.tabs[i].id);
    this.list.dataset.chapter=id;
    this.summary.textContent=i===0?'选一处指路。已追踪的地点与家书去处排在前面。':
      i===1?'最近八十则相逢与收获。':i===2?'三片残拓拼成一景。鎏金宝箱可得本地金印。':'试游可直接前往据点、相逢之处或藏宝地。';
    this.count.textContent=i===0?'已完成 '+items.filter(v=>v.done).length+' / '+items.length:
      i===2?'成景 '+items.filter(v=>v.rubbings===3).length+' / 5　金印 '+items.filter(v=>v.stamp).length+' / 5':
      '共 '+items.length+(i===1?' 则':' 处');
    this.command.hidden=!verb||!items.length;
    this.command.innerHTML=verb?'<kbd>Enter</kbd> '+verb:'';
    this.list.replaceChildren();
    if(!items.length){
      const note=document.createElement('p');note.className='empty';note.textContent=empty;
      this.list.append(note);this.rows=[];
    }else{
      const fragment=document.createDocumentFragment();
      this.rows=items.map((v,n)=>{
        const row=document.createElement(verb?'button':'article');
        row.className='entry';
        row.innerHTML='<canvas width="112" height="112" aria-hidden="true"></canvas><b></b><span></span>';
        const icon=row.firstElementChild;
        if(id==='pages')paintLandscape(icon,v);
        else paint(icon,v.icon);
        row.querySelector('b').textContent=v.name;
        row.querySelector('span').textContent=v.detail||'';
        if(verb){
          row.type='button';
          const end=document.createElement('em');
          end.textContent=v.selected?'指路中':verb;
          row.append(end);
          if(v.selected){row.classList.add('tracked');row.setAttribute('aria-current','location')}
          if(v.done)row.classList.add('done');
          row.onclick=()=>{this.select(n);this.accept()};
        }
        row.tabIndex=-1;
        fragment.append(row);return row;
      });
      this.list.append(fragment);
    }
    this.list.scrollTop=this.scroll[i];
    this.select(this.cursor[i]);
  }
  select(index){
    const i=this.page,previous=this.rows[this.cursor[i]];
    if(previous)previous.removeAttribute('data-current');
    const n=this.cursor[i]=Math.min(this.rows.length-1,Math.max(0,index));
    if(n<0){focus(this.list);return}
    const row=this.rows[n];row.dataset.current='';
    focus(row);row.scrollIntoView({block:'nearest'});
  }
  accept(){
    const v=this.data[this.page][this.cursor[this.page]];
    if(!this.active||!v)return;
    if(this.page===0)this.track(v.id);
    if(this.page===3)this.visit(v.id);
  }
  key(e){
    if(!this.active||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const code=e.code;
    if(e.isComposing||e.repeat&&!['ArrowUp','ArrowDown','PageUp','PageDown'].includes(code))return;
    if(code==='Escape'||code==='KeyL'){this.close();return}
    if(code==='ArrowLeft'||code==='ArrowRight'){
      this.open((this.page+(code==='ArrowLeft'?-1:1)+this.pages)%this.pages);
      return;
    }
    const n=this.cursor[this.page],row=this.rows[n];
    const step=Math.max(1,Math.floor(this.list.clientHeight/(row?.offsetHeight||1))-1);
    if(code==='ArrowDown'||code==='ArrowUp'){this.select(n+(code==='ArrowDown'?1:-1));return}
    if(code==='PageDown'||code==='PageUp'){this.select(n+(code==='PageDown'?step:-step));return}
    if(code==='Home'||code==='End'){this.select(code==='Home'?0:this.rows.length-1);return}
    const active=this.root.activeElement;
    if(code==='Tab'){
      const stops=[this.tabs[this.page],this.exit,row||this.list];
      focus(stops[(stops.indexOf(active)+(e.shiftKey?-1:1)+stops.length)%stops.length]);return;
    }
    if(['Space','Enter','NumpadEnter'].includes(code)){
      if(active===this.exit){this.close();return}
      if(active===this.tabs[this.page])this.select(n);
      else this.accept();
    }
  }
  hide(){
    if(!this.active)return;
    this.host.hidden=true;
    this.list.replaceChildren();this.rows=[];this.data=[];
    if(this.previous?.isConnected)focus(this.previous);
    this.previous=null;
  }
}
