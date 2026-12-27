// On a touch screen, the field and the inner ward have separate input
// owners. A modal always cancels the stick before accepting a new pointer.
export function fieldTouch(command){
  if(!matchMedia('(pointer: coarse)').matches)return null;
  const host=document.createElement('div');
  host.id='journeyPad';host.hidden=true;
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>
    :host{position:fixed;inset:0;pointer-events:none;z-index:4;user-select:none;-webkit-user-select:none;touch-action:none}
    :host([hidden]){display:none}
    button{display:inline-grid;place-items:center;pointer-events:auto;touch-action:none;cursor:pointer;box-sizing:border-box;min-height:41px;-webkit-tap-highlight-color:transparent;
      border:1px solid #f8e6b691;color:#fff6d3;background:#122d2bba;font:17px KaiTi,serif;padding:.4em .7em;border-radius:2px;text-shadow:0 1px 3px #071513}
    button[aria-pressed=true],button:active{background:#892c19da;border-color:#f8dc91}
    .bar,.actions{display:flex;gap:7px;position:absolute;align-items:center}
    .bar{top:max(11px,env(safe-area-inset-top));right:3vw}
    .actions{right:4vw;bottom:max(11vh,58px)}
    .actions button{width:50px;min-height:50px;padding:0;border-radius:50%;font-size:21px}
    #pad{height:clamp(88px,17vmin,142px);aspect-ratio:1;padding:0;position:absolute;bottom:max(9vh,50px);left:5vw;border-radius:50%;background:#14262561}
    #pad i{width:42%;height:42%;background:#fff3cda6;border-radius:50%;box-shadow:inset 0 0 0 2px #30291f76;pointer-events:none}
    #touch-seal{position:absolute;left:4vw;top:max(11px,env(safe-area-inset-top))}
    #touch-tutorial{position:absolute;left:50%;top:max(11px,env(safe-area-inset-top));transform:translateX(-50%);font-size:14px}
    #touch-seal.near{background:#972e1df2;color:#fff3bf;box-shadow:0 0 13px #ffd27c}
    @media(max-width:755px){.bar,#touch-seal{top:max(8vh,55px)}.bar button,#touch-seal{font-size:15px;padding:.45em .6em}}
    @media(max-height:510px){.bar,#touch-seal{top:8px}.bar button,#touch-seal{font-size:14px;min-height:37px}
      .actions{bottom:13vh}.actions button{width:44px;min-height:44px}#pad{bottom:12vh}}
    @media(max-width:560px) and (max-height:510px){.bar,#touch-seal{top:40px}.bar button,#touch-seal{font-size:13px;min-height:30px}}
    @media(max-width:410px){.bar{gap:4px;right:2vw}.bar button,#touch-seal{font-size:14px;padding:.42em .46em}#touch-seal{left:2vw}}
    @media(max-width:355px){.bar button,#touch-seal{padding:.38em .34em;font-size:13px}}
    @media(min-width:756px) and (max-width:1120px){.bar button{font-size:15px;padding:.4em .53em}.bar{gap:4px;right:2vw}}
    @media(min-width:561px) and (max-width:755px) and (max-height:510px){.bar{right:1.2vw;gap:4px}.bar button{font-size:13px;padding:.4em .36em}}
    [hidden]{display:none!important}
    #touch-seal{top:auto;left:auto;right:5vw;bottom:calc(max(11vh,58px) + 69px);min-width:75px;font-size:18px;padding:.55em}
    #touch-tutorial{left:4vw;top:auto;bottom:max(9px,env(safe-area-inset-bottom));transform:none;min-height:32px;font-size:13px}
    @media(max-width:780px){
      .bar{top:max(8px,env(safe-area-inset-top));right:1.6vw;gap:4px}
      .bar button{min-height:36px;padding:.42em;font-size:14px}
    }
    @media(max-width:590px){.bar{top:max(107px,16vh);right:3vw}.bar button{font-size:14px}}
    @media(max-height:510px){#touch-seal{bottom:calc(13vh + 54px);min-height:40px;font-size:16px}}
  </style>
  <button id="touch-seal" data-cmd="shrine">寻枫</button>
  <button id="touch-tutorial" data-cmd="skip-tutorial" hidden>跳过引路</button>
  <div class="bar"><button data-cmd="ledger">手册</button><button data-cmd="map">山河图</button><button data-cmd="bag" title="查看穿戴与行囊">行囊</button><button data-cmd="sword">换刃</button>
    <button data-cmd="leave">归卷</button></div>
  <button id="pad" aria-label="移动方向"><i></i></button>
  <div class="actions"><button data-cmd="guard" aria-label="弹剑格挡">弹</button><button data-cmd="roll">滚</button><button data-cmd="dash">冲</button></div>`;
  document.body.append(host);
  const pad=root.querySelector('#pad'),seal=root.querySelector('#touch-seal'),tutorial=root.querySelector('#touch-tutorial');
  const ledger=root.querySelector('[data-cmd="ledger"]');
  let pointer=null,x=0,y=0;
  function drag(e){
    if(pointer!==e.pointerId)return;
    const b=pad.getBoundingClientRect(),dx=e.clientX-b.x-b.width/2,dy=e.clientY-b.y-b.height/2;
    const len=Math.hypot(dx,dy),s=Math.min(1,b.width*.31/(len||1));
    x=len<b.width*.09?0:dx/len;y=len<b.width*.09?0:dy/len;
    pad.firstElementChild.style.transform='translate('+dx*s+'px,'+dy*s+'px)';
  }
  function reset(){
    if(pointer!==null&&pad.hasPointerCapture(pointer))pad.releasePointerCapture(pointer);
    pointer=null;x=y=0;pad.firstElementChild.style.transform='';
  }
  pad.onpointerdown=e=>{
    if(pointer!==null)return;
    e.preventDefault();pad.setPointerCapture(e.pointerId);pointer=e.pointerId;drag(e);
  };
  pad.onpointermove=drag;
  pad.onpointercancel=pad.onpointerup=pad.onlostpointercapture=e=>{if(pointer===e.pointerId)reset()};
  // Resolve timing-sensitive actions on contact, not on finger lift.
  const actions=root.querySelector('.actions');
  actions.onpointerdown=e=>{
    const cmd=e.target.closest('button')?.dataset.cmd;
    if(cmd&&!host.hidden){e.preventDefault();command(cmd)}
  };
  root.addEventListener('click',e=>{
    if(actions.contains(e.target)&&e.detail)return;
    const cmd=e.target.closest('button')?.dataset.cmd;
    if(cmd&&!host.hidden)command(cmd);
  });
  let last='';
  return {get x(){return x},get y(){return y},reset,
    update(show,near,tracking,tutorialVisible=false,canRead=false,story=false){
      const sig=[show,near,tracking,tutorialVisible,canRead,story].join('/');if(sig===last)return;
      last=sig;host.hidden=!show;if(!show){reset();return}
      seal.classList.toggle('near',!!near);seal.textContent=near||(tracking?'止引':'寻枫');
      seal.hidden=story&&!near;seal.dataset.cmd=near?'interact':'shrine';
      tutorial.hidden=!tutorialVisible;ledger.hidden=!canRead;
    }
  };
}
