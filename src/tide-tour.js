// The guest scroll is deliberately separate from a new game. Its small
// explored region is produced with the same sight radius as a normal player.
import {Game} from './game.js';
import {snapshot,validate} from './archive.js';
import {Journey,need} from './growth.js';
import {example} from './seal/trial.js';
import {nearbyShrines} from './maple-shrine.js';

export function ferryTour(seed='Stone',extra=0){
  const g=new Game({seed,wide:true,quiet:true}),v=g.passage;
  const tree=nearbyShrines(g.land,0,0)[0],bank=v.gate;
  const visit=(x,y)=>{g.p.x=x;g.p.y=y;v.observe(g)};
  function explore(s,radius,tilt){
    for(let i=0;i<=256;i++){
      const a=i/256*Math.PI*7.5,r=radius*i/256*(1+.115*Math.cos(3*a+tilt)+.095*Math.sin(2*a-.72));
      visit(s.x+Math.cos(a)*r*1.21,s.y+Math.sin(a)*r*.86);
    }
  }
  function travel(s){
    const {x,y}=g.p,dx=s.x-x,dy=s.y-y;
    for(let i=0;i<=144;i++){
      const k=i/144,q=Math.sin(k*9)*Math.sin(k*Math.PI)*.093;
      visit(x+dx*k-dy*q,y+dy*k+dx*q);
    }
  }
  explore({x:0,y:0},1790,1.3);travel(tree);explore(tree,2160,.47);
  travel(bank);explore(bank,2410,2.9);
  g.run=new Journey({history:example(1).history.slice(0,9),xp:need(10)+extra});
  g.p.hp=g.p.maxHP=g.run.stats.life;g.p.a=-Math.PI/2;
  visit(bank.x,bank.y+92);v.message='';
  return validate(snapshot(g));
}
