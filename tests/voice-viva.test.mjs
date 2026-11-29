import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createVoiceViva} from '../public/voice-viva.mjs';
import {createPilotEvidence} from '../public/pilot-evidence.mjs';

function harness(submit=async()=>({ok:true,prompt:'Confirm what I heard.',stage:'confirm'}),startImmediately=true) {
  let clock=0,seq=0;const timers=new Map(),mics=[],spoken=[],states=[],texts=[],events=[];
  const controller=createVoiceViva({
    recognize:()=>{const mic={start(){if(startImmediately)this.onstart?.();},abort(){this.aborted=true;}};mics.push(mic);return mic;},
    speak:(text,done,fail)=>spoken.push({text,done,fail}),cancelSpeech:()=>{},submit,
    transcript:text=>texts.push(text),status:(state,message)=>states.push({state,message}),event:e=>events.push(e),
    setTimer:(fn,delay)=>{const id=++seq;timers.set(id,{fn,at:clock+delay});return id;},clearTimer:id=>timers.delete(id),now:()=>clock
  });
  const advance=ms=>{clock+=ms;for(const [id,timer]of [...timers])if(timer.at<=clock&&timers.delete(id))timer.fn();};
  const result=(text,final=true)=>mics.at(-1).onresult({results:[Object.assign([{transcript:text}],{isFinal:final})]});
  return {controller,mics,spoken,states,texts,events,advance,result};
}
test('voice listens after speech, submits final text once, reads confirmation, then listens again',async()=>{
  const submitted=[];const h=harness(async text=>{submitted.push(text);return {ok:true,prompt:'Confirm this?',stage:'confirm'};});
  h.controller.start('Predict.');assert.equal(h.mics.length,0);h.spoken[0].done();assert.equal(h.controller.getState(),'listening');
  const staleEnd=h.mics[0].onend;h.result('ek because copy');h.advance(2199);assert.equal(submitted.length,0);h.advance(1);
  staleEnd();await new Promise(setImmediate);assert.deepEqual(submitted,['ek because copy']);assert.equal(h.spoken.at(-1).text,'Confirm this?');
  h.spoken.at(-1).done();assert.equal(h.mics.length,2);
});
test('opening microphone is distinct from actual listening; late start cannot revive a paused viva',()=>{
  const h=harness(undefined,false);h.controller.start('Question');h.spoken[0].done();assert.equal(h.controller.getState(),'starting');
  const lateStart=h.mics[0].onstart;h.controller.pause();lateStart();assert.equal(h.controller.getState(),'paused');
  h.controller.resume();h.spoken.at(-1).done();assert.equal(h.controller.getState(),'starting');h.mics.at(-1).onstart();assert.equal(h.controller.getState(),'listening');
});
test('pause invalidates speech, recognition and timer callbacks',()=>{
  const h=harness();h.controller.start('Question');const oldSpeech=h.spoken[0].done;h.controller.pause();oldSpeech();assert.equal(h.mics.length,0);
  h.controller.resume();h.spoken.at(-1).done();const oldResult=h.mics[0].onresult;h.result('two');h.controller.stop();h.advance(3000);
  oldResult({results:[Object.assign([{transcript:'late'}],{isFinal:true})]});assert.equal(h.controller.getState(),'off');assert.equal(h.events.filter(e=>e.type==='turn-submitted').length,0);
});
test('interim speech never autosends, no-speech and permission errors pause without retry',()=>{
  const h=harness();h.controller.start('Question');h.spoken[0].done();h.result('maybe',false);h.advance(3000);assert.equal(h.controller.getState(),'listening');
  h.mics[0].onerror({error:'not-allowed'});h.advance(60000);assert.equal(h.controller.getState(),'paused');assert.equal(h.mics.length,1);assert.match(h.states.at(-1).message,/permission/);
});
test('network failure preserves transcript and does not speak or listen again',async()=>{
  const h=harness(async()=>({ok:false}));h.controller.start('Question');h.spoken[0].done();h.result('two');h.advance(2200);await new Promise(setImmediate);
  assert.equal(h.controller.getState(),'paused');assert.equal(h.texts.at(-1),'two');assert.equal(h.spoken.length,1);
});
test('stopping during a request cannot reopen the microphone on response',async()=>{
  let finish;const h=harness(()=>new Promise(resolve=>finish=resolve));h.controller.start('Question');h.spoken[0].done();h.result('two');h.advance(2200);h.controller.stop();finish({ok:true,prompt:'Next'});await new Promise(setImmediate);assert.equal(h.controller.getState(),'off');assert.equal(h.spoken.length,1);
});
test('complete result speaks final feedback and never starts another listening turn',async()=>{
  const h=harness(async()=>({ok:true,prompt:'Done.',complete:true,stage:'complete'}));h.controller.start('Question');h.spoken[0].done();h.result('haan');h.advance(2200);await new Promise(setImmediate);h.spoken.at(-1).done();assert.equal(h.controller.getState(),'complete');assert.equal(h.mics.length,1);
});
test('spoken pause and repeat commands stay local; missing speech completion times out',async()=>{
  const h=harness();h.controller.start('Question');h.spoken[0].done();h.result('pause viva');h.advance(2200);assert.equal(h.controller.getState(),'paused');
  h.controller.resume();h.advance(45000);assert.equal(h.controller.getState(),'paused');assert.match(h.states.at(-1).message,/did not finish/);assert.equal(h.events.filter(e=>e.type==='turn-submitted').length,0);
});
test('inactive pause cannot opt into the viva; natural recognition end preserves correction delay',async()=>{
  const h=harness();h.controller.pause();assert.equal(h.controller.getState(),'off');h.controller.resume('No');assert.equal(h.spoken.length,0);
  h.controller.start('Question');h.spoken[0].done();h.result('pause viva');h.mics[0].onend();assert.equal(h.controller.getState(),'listening');h.advance(2199);assert.equal(h.controller.getState(),'listening');h.advance(1);assert.equal(h.controller.getState(),'paused');assert.equal(h.texts.at(-1),'');
});
test('pilot record preserves provenance and excludes text, audio and credentials',()=>{
  const values=new Map();const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const pilot=createPilotEvidence({storage,id:()=> 'test',now:()=>0});assert.throws(()=>pilot.start('real-ish'));
  assert.equal(pilot.start('simulated-agent',{lessonId:'alias',name:'Private name'}),true);
  pilot.record({type:'turn-returned',text:'private answer',token:'secret',audio:'sample',durationMs:45,ok:true});
  pilot.finish({before:{outputCorrect:true,reasonCorrect:false},after:{outputCorrect:true,reasonCorrect:false}});
  const json=JSON.stringify(pilot.get());assert.doesNotMatch(json,/private|secret|sample|Private/);assert.equal(pilot.get().kind,'simulated-agent');assert.equal(pilot.get().result.freshReason,false);
  assert.deepEqual(createPilotEvidence({storage}).get(),pilot.get());pilot.clear();assert.equal(pilot.get(),null);
});
