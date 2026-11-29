import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const origin=process.env.SMOKE_ORIGIN||'http://127.0.0.1:3000';
const checkpoint=process.env.SMOKE_CHECKPOINT||'/tmp/pehla-farq-smoke.json';
async function request(path,options={}){const response=await fetch(origin+path,options);assert.equal(response.status,options.method==='POST'&&path==='/api/sessions'?201:200);return response.json();}
if(process.argv.includes('--after-restart')){
  const {id,token,version}=JSON.parse(readFileSync(checkpoint));
  const state=await request('/api/sessions/'+id,{headers:{Authorization:'Bearer '+token}});
  assert.equal(state.version,version);assert.equal(state.stage,'confirm');console.log('Docker SQLite session and turn survived container restart.');
}else{
  await request('/api/health');const catalog=await request('/api/lessons');assert.equal(catalog.lessons.length,8);
  const home=await fetch(origin+'/');assert.equal(home.status,200);assert.match(home.headers.get('content-type')||'',/text\/html/);
  const html=await home.text();for(const marker of ['Pehla Farq','id="lesson-grid"','id="answer-form"'])assert.ok(html.includes(marker),'Main app screen is missing: '+marker);
  for(const lesson of catalog.lessons){const session=await request('/api/sessions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lessonId:lesson.id})});assert.equal(session.lessonId,lesson.id);}
  const session=await request('/api/sessions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lessonId:'alias'})});
  const body=JSON.stringify({text:'one because backup is a separate copy',version:session.version,requestId:'docker-smoke-turn'});
  const options={method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.token},body};
  const state=await request('/api/sessions/'+session.id+'/turn',options);assert.equal(state.stage,'confirm');
  const repeated=await request('/api/sessions/'+session.id+'/turn',options);assert.equal(repeated.version,state.version);
  writeFileSync(checkpoint,JSON.stringify({id:session.id,token:session.token,version:state.version}),{mode:0o600});
  for(const file of ['/','/voice-viva.mjs','/pilot-evidence.mjs']){const response=await fetch(origin+file);assert.equal(response.status,200);}
  console.log('Docker health, eight lessons, frontend modules and idempotent saved turn passed.');
}
