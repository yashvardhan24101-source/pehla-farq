import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../worker/handler.mjs';

function database() {
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../drizzle/0000_sessions.sql',import.meta.url),'utf8'));
  const prepare=sql => {
    let parameters=[];
    return {
      bind(...values) {parameters=values; return this;},
      async first() {return db.prepare(sql).get(...parameters) || null;},
      async run() {return {meta:db.prepare(sql).run(...parameters)};}
    };
  };
  return {DB:{prepare,async batch(statements) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const results=[];
      for (const statement of statements) results.push(await statement.run());
      db.exec('COMMIT'); return results;
    } catch(error) {db.exec('ROLLBACK'); throw error;}
  }},close:()=>db.close()};
}

test('Worker D1 adapter serves assets, authenticates sessions, persists lesson and retries atomically',async () => {
  const env=database();
  const send=async (path,body,token) => {
    const headers={'Content-Type':'application/json'};
    if (token) headers.Authorization=`Bearer ${token}`;
    const response=await worker.fetch(new Request('https://example.test'+path,{method:body ? 'POST' : 'GET',headers,body:body ? JSON.stringify(body):undefined}),env);
    return {status:response.status,data:await response.json()};
  };
  try {
    const page=await worker.fetch(new Request('https://example.test/'),env);
    assert.equal(page.status,200);
    assert.match(await page.text(),/Pehla Farq/);
    const catalog=await send('/api/lessons');
    assert.equal(catalog.status,200);
    assert.deepEqual(catalog.data.lessons.map(lesson=>lesson.id).sort(),[
      'alias','cpp-values','css-box','js-references','loops','nested','range','teach-coach'
    ]);
    assert.equal(catalog.data.lessons.find(lesson=>lesson.id==='js-references').languageId,'javascript');
    assert.equal((await send('/api/sessions',{lessonId:'unknown'})).status,400);
    const other=await send('/api/sessions',{lessonId:'js-references'});
    assert.equal(other.status,201);
    assert.equal(other.data.lessonId,'js-references');
    assert.equal(other.data.languageId,'javascript');
    const restored=await send('/api/sessions/'+other.data.id,undefined,other.data.token);
    assert.equal(restored.data.lessonId,'js-references');
    assert.equal(restored.data.trace,null);
    const created=await send('/api/sessions',{});
    assert.equal(created.status,201);
    let state=created.data;
    const {id,token}=state;
    const base=`/api/sessions/${id}`;
    assert.equal((await send(base)).status,401);
    const turn={text:'ek kyunki backup alag copy hai',version:0,requestId:'first'};
    const first=await send(base+'/turn',turn,token);
    assert.equal(first.data.stage,'confirm');
    assert.deepEqual((await send(base+'/turn',turn,token)).data,first.data);
    assert.equal((await send(base+'/turn',{...turn,text:'different'},token)).status,409);
    state=first.data;
    for (const text of ['haan','make it a copy','next','8 9 because working mutates the shared list then refers to a new list','haan']) {
      const response=await send(base+'/turn',{text,version:state.version,requestId:crypto.randomUUID()},token);
      assert.equal(response.status,200);
      state=response.data;
    }
    assert.equal(state.stage,'complete');
    assert.equal(state.summary.transferCorrect,true);
    const resumed=await send(base,undefined,token);
    assert.equal(resumed.data.version,state.version);
    assert.equal(resumed.data.stage,'complete');
  } finally {env.close();}
});
