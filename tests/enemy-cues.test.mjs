import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {localBuild} from '../scripts/bundle.mjs';

// Load the actual Canvas HUD, omitting the atlases that Node cannot import.
const [bundle]=(await localBuild({entryPoints:[fileURLToPath(new URL('../src/danger-art.js',import.meta.url))],
  bundle:true,format:'esm',write:false,loader:{'.png':'empty'}})).outputFiles;
const {combatSigns}=await import('data:text/javascript;base64,'+Buffer.from(bundle.contents).toString('base64'));

test('敌人提示只需要动作和时机，不能读取预判的命中区域或画出攻击路线',()=>{
  const noop=()=>{},labels=[];
  const point=(x,y)=>assert.ok(Math.abs(x)<80&&Math.abs(y)<18,'提示超出了文字和时间条');
  const c={getTransform:()=>({a:1}),save:noop,restore:noop,translate:noop,scale:noop,
    beginPath:noop,closePath:noop,stroke:noop,fill:noop,moveTo:point,lineTo:point,
    fillText:s=>labels.push(s),measureText:s=>({width:s.length*12})};
  const cases=['knife','arrow','shield','pounce','charge','quake','sweep','maple','fissure'].map(kind=>[kind]);
  // These flags identify an action, and disclose no aim or hit geometry.
  cases.push(['knife','counter','反击 · 可弹'],['shield','counter','反击 · 可弹'],
    ['pounce','follow','再扑 · 可弹'],['sweep','reverse','回身扫']);
  for(const [kind,variant,expected] of cases){
    const move=new Proxy({kind,wind:.8,reverse:variant==='reverse',counter:variant==='counter',follow:variant==='follow'},{get(data,key){
      assert.ok(Object.hasOwn(data,key),'绘制提示不应依赖攻击参数 '+String(key));return data[key];
    }});
    const e={x:-366,y:440,r:26,state:'wind',timer:.12,move};
    const g={time:1,p:{x:511,y:-32},foes:[e],waves:{boss:e}};
    if(kind==='maple'||kind==='fissure')g[kind==='maple'?'mark':'crack']={at:.5,hit:1.3};
    labels.length=0;combatSigns(c,g,1);
    assert.equal(labels.length,1,kind);assert.doesNotMatch(labels[0],/\d/);
    if(expected)assert.equal(labels[0],expected);
  }
});
