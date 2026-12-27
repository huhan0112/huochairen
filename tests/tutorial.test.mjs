import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TUTORIAL_STEPS,createTutorial,restoreTutorial,tutorialSnapshot,
  completeTutorialStep,skipTutorial,updateTutorial
} from '../src/tutorial.js';
import {Game} from '../src/game.js';
import {snapshot} from '../src/archive.js';

test('new scroll starts with the seven-step guide',()=>{
  const state=createTutorial(true);
  assert.equal(state.done,false);
  assert.equal(TUTORIAL_STEPS.length,7);
  assert.equal(state.index,0);
});

test('old scrolls default to completed and new state persists',()=>{
  assert.equal(restoreTutorial({},false).done,true);
  const state=createTutorial(true);
  completeTutorialStep(state,'move');
  const restored=restoreTutorial({tutorial:tutorialSnapshot(state)},false);
  assert.equal(restored.index,1);
  assert.equal(restored.done,false);
});

test('guide can be skipped without changing gameplay state',()=>{
  const state=createTutorial(true);
  assert.equal(skipTutorial(state),true);
  assert.equal(state.done,true);
  assert.equal(state.skipped,true);
  assert.equal(updateTutorial({tutorial:state,stats:{strikes:99}},{}),false);
});

test('tutorial is an optional archive field and does not change the save schema',()=>{
  const g=new Game({quiet:true,wide:true});
  g.tutorial=createTutorial(true);
  const data=snapshot(g);
  assert.equal(data.schema,7);
  assert.deepEqual(data.tutorial,{index:0,done:false,skipped:false,flags:{}});
});
