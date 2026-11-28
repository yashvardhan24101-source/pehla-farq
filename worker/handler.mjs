import {createLesson,applyTurn,lessonCatalog,withLessonMetadata} from '../server/tutor.mjs';
import {lessons,assets} from './generated.mjs';

const failure = (status,message) => Object.assign(new Error(message),{status});
const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
async function hash(value) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),value => value.toString(16).padStart(2,'0')).join('');
}
async function input(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) throw failure(415,'Use application/json.');
  const text = await request.text();
  if (new TextEncoder().encode(text).length > 8192) throw failure(413,'Request too large.');
  let value;
  try {value=JSON.parse(text);} catch {throw failure(400,'Invalid JSON.');}
  if (!value || Array.isArray(value) || typeof value !== 'object') throw failure(400,'Expected a JSON object.');
  return value;
}
async function authorized(request,db,id) {
  const token=/^Bearer ([\w-]{32,128})$/.exec(request.headers.get('authorization') || '')?.[1];
  if (!token) throw failure(401,'A session token is required.');
  const row=await db.prepare('SELECT id,version,state FROM sessions WHERE id=? AND token_hash=?').bind(id,await hash(token)).first();
  if (!row) throw failure(401,'Session token is invalid.');
  return row;
}
function replay(prior,version,text) {
  if (prior.version_before !== version || prior.text !== text) throw failure(409,'This requestId belongs to another turn.');
  return json(JSON.parse(prior.response));
}
async function route(request,env) {
  const url=new URL(request.url);
  if (!url.pathname.startsWith('/api/')) {
    const asset=assets[url.pathname === '/' ? '/index.html' : url.pathname];
    if (!asset) return new Response('Page not found',{status:404});
    if (!['GET','HEAD'].includes(request.method)) throw failure(405,'Method not allowed.');
    return new Response(request.method === 'HEAD' ? null : asset.body,{headers:{'content-type':asset.type,'cache-control':'no-cache','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
  }
  if (url.pathname === '/api/lessons' && request.method === 'GET') return json({lessons:lessonCatalog});
  if (!env.DB) throw failure(503,'The lesson database is being connected. Please retry shortly.');
  const db=env.DB;
  if (url.pathname === '/api/health' && request.method === 'GET') {
    await db.prepare('SELECT 1 FROM sessions LIMIT 1').first();
    return json({ok:true});
  }
  if (url.pathname === '/api/sessions' && request.method === 'POST') {
    const {lessonId='alias'}=await input(request);
    if (!lessonCatalog.some(lesson=>lesson.id===lessonId)) throw failure(400,'Unknown lesson.');
    const id=crypto.randomUUID();
    const token=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
    const state=createLesson(lessons,lessonId);
    await db.prepare('INSERT INTO sessions(id,token_hash,version,state) VALUES(?,?,0,?)').bind(id,await hash(token),JSON.stringify(state)).run();
    return json({id,token,version:0,...state},201);
  }
  const match=/^\/api\/sessions\/([a-zA-Z0-9-]+)(\/turn)?$/.exec(url.pathname);
  if (!match) throw failure(404,'Unknown API route.');
  const id=match[1];
  const row=await authorized(request,db,id);
  if (!match[2] && request.method === 'GET') return json({id,version:row.version,...withLessonMetadata(JSON.parse(row.state))});
  if (!match[2] || request.method !== 'POST') throw failure(405,'Method not allowed.');
  const {text,version,requestId}=await input(request);
  if (typeof text !== 'string' || !text.trim() || text.length > 1000) throw failure(400,'Provide 1–1000 characters of speech.');
  if (!Number.isSafeInteger(version) || version < 0) throw failure(400,'Provide the current session version.');
  if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(requestId)) throw failure(400,'Provide a valid requestId.');
  const spoken=text.trim();
  const prior=await db.prepare('SELECT response,version_before,text FROM turns WHERE session_id=? AND request_id=?').bind(id,requestId).first();
  if (prior) return replay(prior,version,spoken);
  if (version !== row.version) throw failure(409,'Session changed. Reload it and try again.');
  const state=JSON.parse(row.state);
  if (state.stage === 'complete' || version >= 80) throw failure(409,'Start another session to continue.');
  const next=applyTurn(state,spoken,lessons);
  const snapshot={id,version:version+1,...next};
  let result;
  try {
    // D1 executes this batch atomically. An optimistic version guard and unique
    // turn/version keys prevent overlapping submissions from advancing twice.
    result=await db.batch([
      db.prepare('INSERT INTO turns(session_id,request_id,version_before,text,response) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM sessions WHERE id=? AND version=?)').bind(id,requestId,version,spoken,JSON.stringify(snapshot),id,version),
      db.prepare('UPDATE sessions SET state=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND version=? AND EXISTS (SELECT 1 FROM turns WHERE session_id=? AND request_id=?)').bind(JSON.stringify(next),id,version,id,requestId)
    ]);
  } catch (error) {
    const existing=await db.prepare('SELECT response,version_before,text FROM turns WHERE session_id=? AND request_id=?').bind(id,requestId).first();
    if (existing) return replay(existing,version,spoken);
    if (/UNIQUE|constraint/i.test(error.message)) throw failure(409,'Session changed. Reload it and try again.');
    throw error;
  }
  if (!result[0].meta.changes || !result[1].meta.changes) {
    const existing=await db.prepare('SELECT response,version_before,text FROM turns WHERE session_id=? AND request_id=?').bind(id,requestId).first();
    if (existing) return replay(existing,version,spoken);
    throw failure(409,'Session changed. Reload it and try again.');
  }
  return json(snapshot);
}
export default {async fetch(request,env) {
  try {return await route(request,env);} catch(error) {
    return json({error:error.status ? error.message : 'The lesson could not be saved. Please try again.'},error.status || 500);
  }
}};
