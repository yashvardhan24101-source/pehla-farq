import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const projectDirectory = fileURLToPath(new URL('..', import.meta.url));
const turnPath = (session) => '/api/sessions/' + session.id + '/turn';
const sessionPath = (session) => '/api/sessions/' + session.id;
const copiedListClaim = 'one because backup is a separate copy';
const correctTransfer =
  '8 9 because mutation affects the shared list and working is rebound to a new list';

let tempDirectory;
let runningServer;
let baseUrl;

async function startServer() {
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: projectDirectory,
    env: { ...process.env, PORT: '0', DB_PATH: join(tempDirectory, 'practice.sqlite') },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  runningServer = child;
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  const lines = createInterface({ input: child.stdout });
  try {
    baseUrl = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Server did not start within 8 seconds. ' + stderr));
      }, 8_000);
      lines.on('line', (line) => {
        const match = line.match(/Listening on (http:\/\/127\.0\.0\.1:\d+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
      child.once('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      child.once('exit', (code) => {
        clearTimeout(timeout);
        reject(new Error('Server exited with code ' + code + '. ' + stderr));
      });
    });
  } finally {
    lines.close();
  }
  await request('/api/health');
}

async function stopServer() {
  const child = runningServer;
  runningServer = undefined;
  if (child?.pid && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }
}

before(async () => {
  tempDirectory = await mkdtemp(join(tmpdir(), 'pehla-farq-test-'));
  await startServer();
});

after(async () => {
  await stopServer();
  if (tempDirectory) await rm(tempDirectory, { recursive: true, force: true });
});

async function request(path, { body, token, expectStatus = 200 } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(baseUrl + path, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5_000),
  });
  const responseBody = await response.text();
  assert.equal(response.status, expectStatus, path + ' returned ' + responseBody);
  return responseBody ? JSON.parse(responseBody) : undefined;
}

const createSession = () => request('/api/sessions', { body: {}, expectStatus: 201 });
const getSession = (session, token = session.token) => request(sessionPath(session), { token });

function submit(session, version, text, requestId, expectStatus = 200) {
  return request(turnPath(session), {
    body: { version, text, requestId },
    token: session.token,
    expectStatus,
  });
}

test('unknown and conflicting explanations do not expose a grade or trace', async () => {
  const session = await createSession();
  assert.equal(session.stage, 'predict');
  const unknown = await submit(session, session.version, 'I have no idea yet', 'unknown-explanation');
  assert.equal(unknown.stage, 'predict');
  assert.equal(unknown.claim?.count ?? null, null);
  assert.equal(unknown.trace, null);
  assert.equal(unknown.summary, null);
  const unclear = await submit(
    session, unknown.version, 'one or two because backup is a copy', 'conflicting-counts'
  );
  assert.equal(unclear.stage, 'predict');
  assert.equal(unclear.trace, null);
  assert.equal(unclear.summary, null);
});

test('negation and a clear Hinglish correction reach the confirmed prediction as intended', async () => {
  const session = await createSession();
  const prediction = await submit(
    session, session.version, 'do nahi, ek, kyunki backup ek alag copy hai', 'hinglish-correction'
  );
  assert.equal(prediction.stage, 'confirm');
  assert.equal(prediction.claim.count, 1);
  assert.equal(prediction.claim.reason, 'copy');
  assert.equal(prediction.trace, null);
  assert.equal(prediction.summary, null);

  const revised = await submit(
    session,
    prediction.version,
    'two because backup is not a separate copy; both point to the same list',
    'negative-copy-revision',
  );
  assert.equal(revised.stage, 'confirm');
  assert.equal(revised.claim.count, 2);
  assert.equal(revised.claim.reason, 'alias');
  assert.equal(revised.trace, null);
  assert.equal(revised.summary, null);

  const spokenAlias = await submit(
    session,
    revised.version,
    'do kyunki dono ek hi list pe hain',
    'number-in-the-explanation',
  );
  assert.equal(spokenAlias.stage, 'confirm');
  assert.equal(spokenAlias.claim.count, 2);
  assert.equal(spokenAlias.claim.reason, 'alias');
});

test('bearer tokens isolate sessions and retries cannot duplicate a turn', async () => {
  const first = await createSession();
  const other = await createSession();
  const denied = await fetch(baseUrl + sessionPath(first), {
    headers: { Authorization: 'Bearer ' + other.token },
    signal: AbortSignal.timeout(5_000),
  });
  assert.ok([401, 403, 404].includes(denied.status), 'another learner cannot read this session');
  const deniedWrite = await fetch(baseUrl + turnPath(first), {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + other.token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ version: first.version, text: copiedListClaim, requestId: 'other-learner' }),
    signal: AbortSignal.timeout(5_000),
  });
  assert.ok([401, 403, 404].includes(deniedWrite.status), 'another learner cannot change this session');
  assert.equal((await getSession(first)).version, first.version);

  const firstTurn = await submit(first, first.version, copiedListClaim, 'predict-once');
  const latest = await submit(first, firstTurn.version, 'yes', 'confirm-once');
  assert.equal(latest.stage, 'replay');
  assert.deepEqual(await submit(first, first.version, copiedListClaim, 'predict-once'), firstTurn);
  await submit(first, first.version, 'no', 'predict-once', 409);
  await submit(first, first.version, 'yes', 'stale-new-request', 409);
  assert.deepEqual(await getSession(first), latest);
  assert.equal((await getSession(other)).version, other.version);
});

test('confirmed prediction survives a server restart and completes with a fresh transfer case', async () => {
  const session = await createSession();
  const draft = await submit(session, session.version, copiedListClaim, 'persist-draft');
  assert.equal(draft.stage, 'confirm');
  assert.equal(draft.trace, null);
  const replay = await submit(session, draft.version, 'yes', 'persist-confirm');
  assert.equal(replay.stage, 'replay');
  assert.ok(replay.trace, 'confirmation reveals the execution trace');

  await stopServer();
  await startServer();
  assert.deepEqual(await getSession(session), replay);
  assert.deepEqual(await submit(session, draft.version, 'yes', 'persist-confirm'), replay);

  const comparison = await submit(session, replay.version, 'make it a copy', 'compare');
  assert.equal(comparison.stage, 'compare');
  const transfer = await submit(session, comparison.version, 'next', 'start-transfer');
  assert.equal(transfer.stage, 'transfer');
  assert.notDeepEqual(transfer.code, draft.code);
  const transferDraft = await submit(session, transfer.version, correctTransfer, 'transfer-draft');
  assert.equal(transferDraft.stage, 'confirm_transfer');
  assert.equal(transferDraft.summary, null, 'transfer must be confirmed before a final score');
  const solved = await submit(session, transferDraft.version, 'yes', 'transfer-confirm');
  assert.equal(solved.stage, 'complete');
  assert.equal(solved.summary.initialCorrect, false);
  assert.equal(solved.summary.transferCorrect, true);
  assert.equal(solved.summary.reasonCorrect, true);
});

test('the correct transfer numbers do not override incorrect causal reasoning', async () => {
  const session = await createSession();
  const prediction = await submit(session, session.version, copiedListClaim, 'predict');
  const replay = await submit(session, prediction.version, 'yes', 'confirm-prediction');
  const comparison = await submit(session, replay.version, 'make it a copy', 'compare');
  const transfer = await submit(session, comparison.version, 'next', 'transfer');
  const incorrectReason =
    '8 9 because it is not a shared list and working is not rebound to a new list';
  const pending = await submit(session, transfer.version, incorrectReason, 'transfer-reason');
  assert.equal(pending.stage, 'confirm_transfer');
  assert.equal(pending.summary, null);
  const complete = await submit(session, pending.version, 'yes', 'confirm-transfer');
  assert.equal(complete.stage, 'complete');
  assert.equal(complete.summary.after.outputCorrect, true);
  assert.equal(complete.summary.after.reasonCorrect, false);
  assert.equal(complete.summary.transferCorrect, false);
});
