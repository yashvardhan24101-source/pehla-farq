import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validDate,dateKey,taskTiming,revisionQueue,normalizeHub} from '../public/student-hub.mjs';

test('planner validates real calendar dates and distinguishes local due dates',()=>{
  assert.equal(validDate('2026-02-30'),false);
  assert.equal(validDate('2028-02-29'),true);
  assert.equal(validDate('tomorrow'),false);
  const now=new Date(2026,10,29,0,10);
  assert.equal(dateKey(now),'2026-11-29');
  assert.equal(taskTiming({due:'2026-11-29'},now),'Due today');
  assert.equal(taskTiming({due:'2026-11-28'},now),'Overdue');
  assert.equal(taskTiming({due:'2026-11-28',done:true},now),'Done');
  assert.equal(taskTiming({due:''},now),'No date yet');
});

test('revision uses the latest attempt, retries failed fresh cases, and spaces successful cases',()=>{
  const now=Date.parse('2026-11-29T12:00:00Z');
  const catalog=['alias','loops','nested','range'].map(id=>({id}));
  const journal=[
    {lessonId:'alias',at:'2026-11-20T12:00:00Z',summary:{transferCorrect:false}},
    {lessonId:'alias',at:'2026-11-29T11:00:00Z',summary:{transferCorrect:true}},
    {lessonId:'loops',at:'2026-11-29T11:00:00Z',summary:{transferCorrect:false}},
    {lessonId:'nested',at:'2026-11-26T12:00:00Z',summary:{transferCorrect:true}},
    {lessonId:'range',at:'invalid',summary:{transferCorrect:true}}
  ];
  const queue=revisionQueue(catalog,journal,now);
  assert.equal(queue.find(item=>item.id==='alias').due,false,'a newer success replaces an old failed attempt');
  assert.equal(queue.find(item=>item.id==='loops').due,true);
  assert.equal(queue.find(item=>item.id==='nested').due,true,'three-day boundary is inclusive');
  assert.equal(queue.find(item=>item.id==='range').status,'Not tried yet');
  assert.equal(queue.filter(item=>item.due).length,2);
  assert.ok(queue.findIndex(item=>item.id==='loops')<queue.findIndex(item=>item.id==='alias'));
});

test('malformed browser data cannot create invented tasks or exceed storage bounds',()=>{
  const data=normalizeHub({course:42,tasks:[null,{id:'x',title:'Lab',due:'2026-02-30',minutes:999,done:'false'}],notes:'invalid'});
  assert.equal(data.course,'');assert.equal(data.tasks.length,1);
  assert.equal(data.tasks[0].due,'');assert.equal(data.tasks[0].minutes,180);assert.equal(data.tasks[0].done,false);
  assert.deepEqual(data.notes,[]);
  assert.equal(normalizeHub({tasks:Array.from({length:120},(_,i)=>({id:String(i),title:'Lab'}))}).tasks.length,100);
});
