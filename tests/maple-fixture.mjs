// Export an ordinary importable safe scroll at the edge of the valley.
// The browser test imports this through the gallery in an empty profile.
import {Game} from '../src/game.js';
import {snapshot,validate} from '../src/archive.js';
import {nearbyShrines} from '../src/maple-shrine.js';
import {example} from '../src/seal/trial.js';
import {FieldKit} from '../src/field-kit.js';
import {settle} from '../src/seal/loot.js';
const g=new Game({seed:'Jade',quiet:true});
const tree=nearbyShrines(g.land,0,0)[0];
g.run=example(2);g.p.hp=g.p.maxHP=g.run.stats.life;
g.p.x=tree.x;g.p.y=tree.y+95;g.p.a=-Math.PI/2;g.age=8;
if(process.argv.includes('--outfit')){
  // A labelled sample, built through the real award and fitting APIs.
  const kit=new FieldKit();kit.attach(g);
  for(let i=0;i<6;i++){
    const draws=[.85,(i+.5)/6,.02];
    settle(kit.book,0,()=>draws.shift()??0);
  }
  if(!kit.book.best.every(q=>q===1))throw Error('试游装束不完整');
  kit.equip(g,kit.book.best);kit.lastTier=2;
  g.p.hp=g.p.maxHP;
}
const scroll=snapshot(g);
if(process.argv.includes('--outfit'))scroll.updated=Date.UTC(2026,11,24);
process.stdout.write(JSON.stringify(validate(scroll)));
