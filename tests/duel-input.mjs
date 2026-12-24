// Remain self-contained for browser tests that inject this policy as a script.
// Policy 4 receives the release build's warnAt function as s.warnAt.
// Policy 4 follows the visible warning. Keep 3 fixed for historical comparisons.
// Uses only moves a player can perform. Observe once per 8 simulation ticks.
// Policy 0 stands still; policy 1 repositions without invulnerability;
// Policy 2 also rolls or dashes in response to committed attacks. Policy 3
// looks for the same openings 330 ms before release to measure input delay.
export function duelInput(g,mode,s){
  s.cue=null;
  const visible=mode===4,cue=mode===3||visible;if(cue)mode=2;
  const {sin,cos,hypot,atan2,PI}=Math,p=g.p,t=g.time;
  if(mode===0)return {auto:true,mx:0,my:0};
  let evade=null;
  if(t<s.until)return {auto:true,mx:cos(s.heading),my:sin(s.heading)};
  const near=e=>hypot(e.x-p.x,e.y-p.y);
  const enemies=g.foes.filter(e=>!e.dead&&!e.withdraw);
  const score=e=>near(e)-(e.kind===3?220:0)+(e.kind===4&&e.state!=='recover'?80:0);
  const b=enemies.sort((x,y)=>score(x)-score(y))[0];
  let a=b?atan2(b.y-p.y,b.x-p.x):0,move=b&&near(b)>102;
  if(b?.kind===4&&near(b)<115&&b.state!=='recover'){
    move=true;a+=1.54;
  }else if(b&&near(b)<103&&!b.boss&&b.kind!==3&&t%4<1.4){a+=1.65;move=true}
  if(g.mark&&g.mark.hit-t<.78&&near(g.mark)<g.mark.r+25){
    a=near(g.mark)<12?(hypot(p.x,p.y)>110?atan2(-p.y,-p.x):t*.65):atan2(p.y-g.mark.y,p.x-g.mark.x);move=true;
    if(mode===2&&g.mark.hit-t<.36&&!p.dashCD&&p.immune<.045){evade='dash';s.cue=g.mark;s.until=t+.23;s.heading=a}
  }
  if(mode===2&&p.immune<.055&&p.dodgeBuffer<=0){
    const threat=enemies.find(e=>e.move&&e.state==='wind'&&e.timer<(visible?s.warnAt(e.move):cue?.33:.18)&&e.timer>.057&&near(e)<=e.move.radius+(e.move.line?e.move.length:36));
    if(threat){
      const m=threat.move;
      const dir=atan2(-p.y,-p.x);
      a=m.line?m.a+(sin(dir-m.a)>0?1:-1)*PI/2:atan2(threat.y-p.y,threat.x-p.x);
      if(m.kind==='quake'&&g.tier===2&&g.waves.phaseTwo)a=m.a+.81;
      if(m.kind==='arrow'&&near(threat)>205){move=true;a=m.a+PI/2}
      else{
        evade=!p.rollCD?'roll':!p.dashCD?'dash':null;move=true;
        if(evade){s.cue=m;s.until=t+(evade==='roll'?.31:.16);s.heading=a}
      }
    }
    if(g.crack&&g.crack.hit-t<(cue?.33:.14)&&(!p.rollCD||!p.dashCD)){
      evade=!p.rollCD?'roll':'dash';s.cue=g.crack;a=atan2(-p.y,-p.x);move=true;s.until=t+.28;s.heading=a;
    }
  }
  return {auto:true,mx:move?cos(a):0,my:move?sin(a):0,evade};
}