import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diagnosisFor,replayCommand,relatedLessons} from '../public/learning-evidence.mjs';

test('diagnosis never reveals checks before a learner confirms',()=>{
  const session={stage:'confirm',initialClaim:{quote:'two because it is a copy'},trace:{line:2,focusIndex:1,evidence:{outputCorrect:true,reasonCorrect:false,fact:'One object.'}}};
  assert.equal(diagnosisFor(session),null);
  const diagnosis=diagnosisFor({...session,stage:'replay'});
  assert.equal(diagnosis.title,'Right number. Revisit the reason.');
  assert.equal(diagnosis.reasonCorrect,false);
  assert.equal(diagnosis.fact,'One object.');
  assert.equal(diagnosisFor({...session,stage:'transfer'}),null);
});

test('replay commands are exact so ordinary lesson answers are not consumed',()=>{
  assert.equal(replayCommand('Farq dikhao!'),'checkpoint');
  assert.equal(replayCommand('अगला स्टेप'),'next');
  assert.equal(replayCommand('Previous step.'),'previous');
  assert.equal(replayCommand('first step'),'first');
  assert.equal(replayCommand('last step'),'last');
  for (const text of ['next','show the difference because both share one array','two because the next step appends','make it a copy','do not show difference']) assert.equal(replayCommand(text),null);
});

test('cross-language challenges only link reference and value lessons',()=>{
  assert.deepEqual(relatedLessons('alias'),['js-references','cpp-values']);
  assert.deepEqual(relatedLessons('cpp-values'),['alias','js-references']);
  assert.deepEqual(relatedLessons('css-box'),[]);
});
