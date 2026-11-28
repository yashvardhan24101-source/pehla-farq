import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createLesson, applyTurn, lessonCatalog, withLessonMetadata } from './server/tutor.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const lessonDir = path.join(root,'lessons');
const lessons = Object.fromEntries(readdirSync(lessonDir).filter(file => file.endsWith('.json')).map(file => [
  path.basename(file,'.json'), JSON.parse(readFileSync(path.join(lessonDir,file),'utf8'))
]));
const dbPath = process.env.DB_PATH || path.join(root, 'data', 'sessions.sqlite');
if (dbPath !== ':memory:') mkdirSync(path.dirname(dbPath), {recursive:true});
const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA journal_mode=WAL;
  PRAGMA foreign_keys=ON;
  PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, version INTEGER NOT NULL,
    state TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS turns (
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    request_id TEXT NOT NULL, version_before INTEGER NOT NULL, text TEXT NOT NULL,
    response TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(session_id,request_id), UNIQUE(session_id,version_before)
  );
`);
const sql = {
  create:db.prepare('INSERT INTO sessions(id,token_hash,version,state) VALUES(?,?,0,?)'),
  session:db.prepare('SELECT id,version,state FROM sessions WHERE id=? AND token_hash=?'),
  replay:db.prepare('SELECT response,version_before,text FROM turns WHERE session_id=? AND request_id=?'),
  save:db.prepare('UPDATE sessions SET state=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND version=?'),
  log:db.prepare('INSERT INTO turns(session_id,request_id,version_before,text,response) VALUES(?,?,?,?,?)')
};
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript',
  '.mjs':'text/javascript','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml',
  '.webp':'image/webp','.jpeg':'image/jpeg','.jpg':'image/jpeg','.woff2':'font/woff2','.webm':'video/webm',
  '.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.webmanifest':'application/manifest+json'};
const digest = secret => createHash('sha256').update(secret).digest('hex');
const fail = (status,message) => Object.assign(new Error(message),{status});

async function body(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) throw fail(415,'Use application/json.');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8192) throw fail(413,'Request too large.');
    chunks.push(chunk);
  }
  let value;
  try { value = JSON.parse(Buffer.concat(chunks).toString()); } catch { throw fail(400,'Invalid JSON.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw fail(400,'Expected a JSON object.');
  return value;
}

function authenticate(request,id) {
  const token = /^Bearer ([\w-]{32,128})$/.exec(request.headers.authorization || '')?.[1];
  if (!token) throw fail(401,'A session token is required.');
  const row = sql.session.get(id,digest(token));
  if (!row) throw fail(401,'Session token is invalid.');
  return row;
}

function sendJson(response,status,data) {
  response.writeHead(status, {'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
  response.end(JSON.stringify(data));
}

function recordTurn(request,id,{text,version,requestId}) {
  if (typeof text !== 'string' || !text.trim() || text.length > 1000) throw fail(400,'Provide 1–1000 characters of speech.');
  if (!Number.isSafeInteger(version) || version < 0) throw fail(400,'Provide the current session version.');
  if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(requestId)) throw fail(400,'Provide a valid requestId.');
  const spoken = text.trim();
  db.exec('BEGIN IMMEDIATE');
  try {
    const row = authenticate(request,id);
    const prior = sql.replay.get(id,requestId);
    if (prior) {
      if (prior.version_before !== version || prior.text !== spoken) throw fail(409,'This requestId belongs to another turn.');
      db.exec('COMMIT');
      return JSON.parse(prior.response);
    }
    if (row.version !== version) throw fail(409,'Session changed. Reload it and try again.');
    const state = JSON.parse(row.state);
    if (state.stage === 'complete') throw fail(409,'Session is complete.');
    if (version >= 80) throw fail(409,'This session reached its turn limit. Start another session.');
    const next = applyTurn(state,spoken,lessons);
    const snapshot = {id,version:version+1,...next};
    sql.save.run(JSON.stringify(next),id,version);
    sql.log.run(id,requestId,version,spoken,JSON.stringify(snapshot));
    db.exec('COMMIT');
    return snapshot;
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

async function serve(request,response) {
  let route;
  try {route=decodeURIComponent(new URL(request.url,'http://localhost').pathname);}
  catch {throw fail(400,'Malformed URL.');}
  response.setHeader('x-content-type-options','nosniff');
  response.setHeader('referrer-policy','no-referrer');
  if (request.method === 'GET' && route === '/api/health') {
    db.prepare('SELECT 1').get();
    return sendJson(response,200,{ok:true});
  }
  if (request.method === 'GET' && route === '/api/lessons') return sendJson(response,200,{lessons:lessonCatalog});
  if (route === '/api/sessions' && request.method === 'POST') {
    const { lessonId = 'alias' } = await body(request);
    if (!lessonCatalog.some(lesson => lesson.id === lessonId)) throw fail(400,'Unknown lesson ID.');
    const id = randomUUID();
    const token = randomBytes(32).toString('base64url');
    const state = createLesson(lessons,lessonId);
    sql.create.run(id,digest(token),JSON.stringify(state));
    return sendJson(response,201,{id,token,version:0,...state});
  }
  const match = /^\/api\/sessions\/([a-zA-Z0-9-]+)(\/turn)?$/.exec(route);
  if (match) {
    if (!match[2] && request.method === 'GET') {
      const {id,version,state} = authenticate(request,match[1]);
      return sendJson(response,200,{id,version,...withLessonMetadata(JSON.parse(state))});
    }
    if (match[2] && request.method === 'POST') return sendJson(response,200,recordTurn(request,match[1],await body(request)));
    throw fail(405,'Method not allowed.');
  }
  if (route.startsWith('/api/')) throw fail(404,'Unknown API route.');
  if (!['GET','HEAD'].includes(request.method)) throw fail(405,'Method not allowed.');
  if (route.includes('\\') || route.includes('\0')) throw fail(400,'Invalid path.');
  const filename = path.resolve(publicDir,'.' + (route==='/' ? '/index.html' : route));
  if (!filename.startsWith(publicDir+path.sep)) throw fail(404,'File not found.');
  try {
    if (!(await stat(filename)).isFile()) throw fail(404,'File not found.');
    const content = request.method === 'HEAD' ? undefined : await readFile(filename);
    response.writeHead(200,{'content-type':mime[path.extname(filename)] || 'application/octet-stream','cache-control':'no-cache'});
    response.end(content);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') throw fail(404,'File not found.');
    throw error;
  }
}

const server = http.createServer((req,res) => {
  serve(req,res).catch(error => {
    if (!error.status) console.error('Request failed:',error.message);
    sendJson(res,error.status || 500,{error:error.status ? error.message : 'Request failed.'});
  });
});
server.requestTimeout=15000;
const host = process.env.HOST || '127.0.0.1';
server.listen(Number(process.env.PORT || 3000),host,() => {
  console.log(`Listening on http://${host}:${server.address().port}`);
});
function shutdown() { server.close(() => db.close()); }
process.once('SIGINT',shutdown);
process.once('SIGTERM',shutdown);
