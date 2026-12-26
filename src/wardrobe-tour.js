// A reversible fitting session. It uses precisely the normal archive, kit,
// arena and equip paths but never owns a numbered local storage slot.
import {Game} from './game.js';
import {snapshot,validate} from './archive.js';
import {nearbyShrines} from './maple-shrine.js';
import {example} from './seal/trial.js';
import {FieldKit} from './field-kit.js';
import {CATALOGUE} from './catalogue.js';
import {addPiece} from './seal/loot.js';
import {TRIAL_HERBS} from './medicine.js';

export function tourData(row=7){
  if(!Number.isInteger(row)||row<0||row>=12)throw RangeError('未知行装');
  const g=new Game({seed:'Jade',quiet:true}),tree=nearbyShrines(g.land,0,0)[0];
  g.run=example(2);
  g.p.x=tree.x;g.p.y=tree.y+95;g.p.a=-Math.PI/2;g.age=8;
  const kit=new FieldKit();kit.attach(g);
  for(const item of CATALOGUE)addPiece(kit.book,item);
  kit.book.fieldDrops=CATALOGUE.length;kit.book.herbs=TRIAL_HERBS;
  kit.lastTier=2;
  kit.equip(g,Array(6).fill(row%4),0,Array(6).fill(Math.floor(row/4)));
  g.p.hp=g.p.maxHP;
  return validate(snapshot(g));
}
