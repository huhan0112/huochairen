import {townPlan,Towns} from '../jianghu/settlements.js';
import {distance,Passage} from '../passage.js';
import {Waves} from '../waves.js';
import {newWorld,readyToCross} from './state.js';
import {CAMERA_LIFT,STEP} from '../math.js';
import {cloth,poseAt} from '../rig.js';
import {resetArt} from '../weapon-art.js';
import {clearCombatInput} from '../skills.js';

// A gate is a physical place. Before the write, only the candidate position,
// survey and local growth exist. A failed write restores the living scene,
// including the camera, old survey, nearby opponents and battle cooldowns.
export function transfer(g,next,save,through=null){
  const s=g.saga,j=g.jianghu,towns=j.towns,ascend=next===s.world+1;
  if(!Number.isInteger(next)||next<0||next>3||g.ended||g.p.down||g.run.choices||s.battle||
    (!through&&next===s.visit)||next>s.world&&!ascend)return false;
  if(through){
    if(next!==s.visit||!towns.inTown(g.p)||!towns.towns.includes(through)||!g.passage.seen(through.x,through.y))return false;
  }else if(distance(g.p,towns.site('city.platform'))>127||ascend&&!readyToCross(g))return false;
  const dest=through??townPlan(g.land,next).spots.get('city.platform');
  const old={saga:s,passage:g.passage,run:g.run,p:g.p,age:g.age,killsToHeal:g.killsToHeal,waves:g.waves};
  let ok=false;
  if(ascend)save.preserve?.();
  try{
    g.p={...g.p,x:dest.x,y:dest.y+42,vx:0,vy:0,kx:0,ky:0,immune:2.4,action:null,focus:null,silk:null,feet:null,pose:null};
    if(ascend)newWorld(g);else g.saga={...s,visit:next};
    g.passage=new Passage(g,{...old.passage.snapshot(),focus:''});
    g.waves=new Waves(g.land.seed);
    ok=save((through?'road/'+through.id:'world/'+next)+'/'+s.world)===true;
  }catch{ok=false}
  if(!ok){Object.assign(g,old);return false}
  g.foes.length=g.arrows.length=g.lights.length=0;g.fx.particles.length=g.fx.ghosts.length=g.fx.trails.length=0;
  g.feedback.focus=null;g.survey=null;g.roadCredit=0;g.spawnIn=.45;g.lastCombat=-10;
  g.cam.x=g.p.x;g.cam.y=g.p.y-CAMERA_LIFT;g.started=false;
  clearCombatInput(g.p);resetArt(g.p);g.p.pose=poseAt(g.p);cloth(g.p,STEP);
  j.tracked=null;j.lamps=null;j.activity=null;towns.pinned=null;
  g.land.stream(g.p.x,g.p.y,g.cam.halfW,g.cam.halfH);j.bindTowns(g);
  return true;
}
