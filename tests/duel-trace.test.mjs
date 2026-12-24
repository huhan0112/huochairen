import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('a delayed paired replay links each decision to the exact forecast and is reproducible',()=>{
  const file=fileURLToPath(new URL('duel-bench.mjs',import.meta.url));
  function simulate(){
    const out=execFileSync(process.execPath,[file,'1','0-12','3','--delay=350','--paired','--trace'],{encoding:'utf8'});
    return out.trim().split(/\r?\n/).map(s=>JSON.parse(s));
  }
  const a=simulate();
  assert.deepEqual(a,simulate());
  assert.deepEqual(a.map(x=>x.sword),[0,1,2]);
  for(const {log} of a){
    const moves=new Map(),choices=new Map(),queued=new Map();
    for(const event of log){
      const {tick,move,decision}=event;
      if(event.event==='tell'){
        assert.ok(!moves.has(move)&&event.due>tick);
        moves.set(move,event);
      }
      assert.ok(moves.has(move));
      if(event.event==='observe')choices.set(decision,event);
      if(event.event==='input'){
        assert.equal(tick-choices.get(decision).tick,42);
        assert.equal(move,choices.get(decision).move);
        queued.set(decision,event);
      }
      if(event.event==='evade-start'){
        assert.equal(tick-queued.get(decision).tick,event.after);
        assert.equal(event.kind,queued.get(decision).kind);
        assert.ok(event.after>=1);
      }
    }
    assert.ok(queued.size>0&&log.some(x=>x.event==='contact'&&x.hurt));
  }
});
