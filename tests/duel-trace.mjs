// Optional observer for the benchmark only. Each forecast owns a stable ID
// for its lifetime. A dodge may arrive late, be overwritten or expire while
// the animation is committed, so track each input separately from contact.
export function traceTrial(g){
  const log=[],moves=new WeakMap(),hazards={};
  let serial=0,decision=0,pending=null;
  const tick=()=>Math.round(g.time*120);
  function record(event,data){log.push({tick:tick(),event,...data})}
  function watch(m,kind,remaining,actor){
    if(!m||moves.has(m))return;
    const move=++serial;
    moves.set(m,move);
    record('tell',{move,kind,actor,due:tick()+Math.ceil(remaining*120-1e-8),
      ...(m.reverse?{reverse:true}:{}),...(m.spent?{spent:true}:{})});
  }
  const wound=g.wound.bind(g),start=g.startEvade.bind(g);
  g.wound=(e,...rest)=>{
    const hurt=g.stats.hurt,perfect=g.stats.perfect,from=e.cause||e.move?.kind||e.kind;
    // A ground effect is removed by the trial before wound() is called.
    const move=moves.get(e.cause?hazards[e.cause]:e.move);
    const result=wound(e,...rest);
    record('contact',{move,from,hurt:g.stats.hurt>hurt,perfect:g.stats.perfect>perfect,hp:g.p.hp});
    return result;
  };
  g.startEvade=(kind,a)=>{
    record('evade-start',{...pending,kind,after:pending?tick()-pending.input:null});
    pending=null;
    return start(kind,a);
  };
  return {
    log,
    observe(){
      for(const e of g.foes)if(e.move)watch(e.move,e.move.kind,e.timer,e.boss?'boss':e.kind);
      for(const [name,m] of [['maple',g.mark],['fissure',g.crack]])if(m){
        hazards[name]=m;watch(m,name,m.hit-g.time,'ground');
      }
    },
    decide(kind,m){
      const response={decision:++decision,move:moves.get(m),kind};
      record('observe',response);return response;
    },
    submit(response){
      if(pending)record('superseded',pending);
      pending={...response,input:tick()};
      const a=g.p.action;
      record('input',{...pending,action:a?.kind,cut:a?.cut?.id,progress:a?+(a.t/a.dur).toFixed(4):0});
    },
    afterStep(){
      if(pending&&!g.p.dodgeBuffer){record('expired',pending);pending=null}
    }
  };
}
