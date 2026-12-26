import {readFileSync} from 'node:fs';
import {restore,snapshot} from '../src/archive.js';
import {applyGlamour,rowIds} from '../src/glamour.js';
import {piece} from '../src/catalogue.js';
import {ferryTour} from '../src/tide-tour.js';
import {Wanderings} from '../src/jianghu/field.js';

const example=name=>JSON.parse(readFileSync(new URL(`../examples/Inkbound-${name}.json`,import.meta.url),'utf8'));
export function source(version){
  if(version===2){
    // As in wild.test.mjs, pre-wave saves used the original XP scale.
    const d=example('40');
    d.schema=2;d.run.xp=173;
    for(const k of ['until','waves','legacy','forming'])delete d[k];
    return d;
  }
  if(version===3)return example('40');
  if(version===4)return example('60-maple');
  if(version===5)return example('60-wardrobe');
  if(version===6){
    const g=restore(example('60-wardrobe'));
    applyGlamour(g.travel.book,rowIds(piece(2,1,0)));
    return snapshot(g);
  }
  const g=restore(ferryTour('Stone',13));
  g.jianghu=new Wanderings(g);
  g.jianghu.notes.set('road:home',{kind:'road',code:'exposed'});
  g.p.cooldown.q=1.25;g.p.recharge.q=4;
  return snapshot(g);
}
