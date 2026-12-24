// Read-only test player. Only ordinary movement and combat commands.
export function tideInput(g){
  const {p,foes}=g,dist=a=>Math.hypot(a.y-p.y,a.x-p.x);
  const list=foes.filter(e=>!e.dead&&!e.withdraw).sort((a,b)=>(!!b.eye-!!a.eye)||dist(a)-dist(b));
  const a=list[0],cmd={mx:0,my:0,aim:null,auto:true,fire:false,guard:false,evade:null,sword:p.weapon.id==='sun'?null:1};
  if(!a)return cmd;
  let angle=Math.atan2(a.y-p.y,a.x-p.x),d=dist(a),pace=d>108?1:d<72?-.5:0;
  cmd.aim=angle;
  for(const e of list){
    if(e.state!=='wind'||e.timer>.11)continue;
    const kind=e.move?.kind;
    if(['quake','charge'].includes(kind)){
      if(dist(e)<202){cmd.evade='dash';pace=-1;angle=Math.atan2(e.y-p.y,e.x-p.x);break}
    }else if(dist(e)<253){cmd.guard=true;break}
  }
  if(g.index===1)for(const s of g.waves.swells)if(g.time-s.at>.91&&dist(s.e)<148){cmd.evade='dash';pace=-1;angle=Math.atan2(s.e.y-p.y,s.e.x-p.x)}
  cmd.mx=Math.cos(angle)*pace;cmd.my=Math.sin(angle)*pace;
  return cmd;
}
