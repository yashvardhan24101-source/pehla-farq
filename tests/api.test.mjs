import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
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

const createSession = (lessonId) => request('/api/sessions', {
  body: lessonId ? { lessonId } : {},
  expectStatus: 201,
});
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

const lessonLanguages = {
  alias: 'python',
  'cpp-values': 'cpp',
  'css-box': 'css',
  'js-references': 'javascript',
  loops: 'python',
  nested: 'python',
  range: 'python',
  'teach-coach':'javascript',
};

test('the catalog advertises eight distinct lessons in four languages and rejects an unsupported choice', async () => {
  const { lessons } = await request('/api/lessons');
  assert.deepEqual(lessons.map(({ id }) => id).sort(), Object.keys(lessonLanguages));
  assert.equal(new Set(lessons.map(({ title }) => title)).size, lessons.length);
  for (const lesson of lessons) {
    assert.ok(lesson.title && lesson.concept && lesson.description && lesson.intervention);
    assert.equal(lesson.languageId, lessonLanguages[lesson.id]);
    assert.ok(lesson.language && lesson.extension);
    assert.ok(!('trace' in lesson) && !('summary' in lesson) && !('answer' in lesson));
  }
  await request('/api/sessions', { body: { lessonId: 'unsupported' }, expectStatus: 400 });
  const defaultSession = await createSession();
  assert.equal(defaultSession.lessonId, 'alias');
});

const newLessons = [
  {
    id:'teach-coach',prediction:'two because const freezes the array contents',
    intervention:'try reassignment with let',transfer:'one because const prevents reassignment',
    divergentLine:2,originalOutput:'2',comparisonOutput:'2',transferOutput:'1',
  },
  {
    id: 'loops',
    prediction: 'two because samples accumulate across iterations',
    intervention: 'move the reset outside the loop',
    transfer: 'seven because the total resets each iteration',
    divergentLine: 2,
    divergentOccurrence: 2,
    comparisonOutput: '[3,5]',
    transferOutput: '7',
  },
  {
    id: 'range',
    prediction: 'four because the endpoint is included',
    intervention: 'include the stop',
    transfer: 'three because the stop is excluded and the step is two',
    divergentLine: 4,
    comparisonOutput: '[1,2,3,4]',
    transferOutput: '[2,4,6]',
  },
  {
    id: 'nested',
    prediction: 'one because the copy duplicates each inner list',
    intervention: 'copy each row',
    transfer: 'one because replacing a row changes only the outer copy',
    divergentLine: 2,
    comparisonOutput: '[3]',
    transferOutput: '1',
  },
  {
    id: 'js-references',
    prediction: 'one because assignment copies the array',
    intervention: 'make a spread copy',
    transfer: 'three because the parameter refers to the same array and push mutates it',
    divergentLine: 2,
    originalOutput: '2',
    comparisonOutput: '1',
    transferOutput: '3',
  },
  {
    id: 'cpp-values',
    prediction: 'two because backup is a reference',
    intervention: 'bind a reference',
    transfer: 'two because the parameter is passed by value',
    divergentLine: 5,
    originalOutput: '1',
    comparisonOutput: '2',
    transferOutput: '2',
  },
  {
    id: 'css-box',
    prediction: '200 because the width already includes padding and border',
    intervention: 'switch to border box',
    transfer: '160 because border box includes padding and border',
    divergentSource: /box-sizing/,
    originalOutput: '260',
    comparisonOutput: '200',
    transferOutput: '160',
  },
];

for (const lesson of newLessons) {
  const { id, prediction, intervention, transfer } = lesson;
  test(id + ' completes prediction, comparison and transfer without revealing the answer early', async () => {
    const session = await createSession(id);
    assert.equal(session.lessonId, id);
    assert.equal(session.languageId, lessonLanguages[id]);
    assert.equal(session.stage, 'predict');
    assert.equal(session.trace, null);
    assert.ok(session.code.length > 0);
    const draft = await submit(session, session.version, prediction, 'predict');
    assert.equal(draft.stage, 'confirm');
    assert.equal(draft.trace, null);
    assert.equal(draft.summary, null);
    const replay = await submit(session, draft.version, 'yes', 'confirm');
    assert.equal(replay.stage, 'replay');
    if (lesson.divergentLine) assert.equal(replay.trace.line, lesson.divergentLine);
    if (lesson.divergentSource) {
      assert.match(replay.trace.frames[replay.trace.focusIndex].source, lesson.divergentSource);
    }
    if (lesson.originalOutput) assert.equal(compactOutput(replay.trace.frames), lesson.originalOutput);
    assert.ok(replay.trace.frames.some(({ line }) => line === replay.trace.line));
    if (lesson.divergentOccurrence) {
      const occurrences = replay.trace.frames.flatMap(({ line }, index) =>
        line === lesson.divergentLine ? [index] : []
      );
      assert.equal(replay.trace.focusIndex, occurrences[lesson.divergentOccurrence - 1]);
    }
    const comparison = await submit(session, replay.version, intervention, 'compare');
    assert.equal(comparison.stage, 'compare');
    assert.notDeepEqual(comparison.code, replay.code);
    assert.notDeepEqual(comparison.trace.frames, comparison.trace.comparison);
    assert.equal(compactOutput(comparison.trace.comparison), lesson.comparisonOutput);
    if (id === 'nested') {
      const shallow = replay.trace.frames[replay.trace.focusIndex];
      const perRow = comparison.trace.comparison.find(({ line }) => line === 2);
      assert.notEqual(shallow.names.readings, shallow.names.backup, 'shallow copy makes a new outer list');
      assert.equal(firstRow(shallow, 'readings'), firstRow(shallow, 'backup'));
      assert.notEqual(firstRow(perRow, 'readings'), firstRow(perRow, 'backup'));
    }
    const fresh = await submit(session, comparison.version, 'next', 'start-transfer');
    assert.equal(fresh.stage, 'transfer');
    assert.equal(fresh.trace, null);
    assert.notDeepEqual(fresh.code, replay.code);
    const transferDraft = await submit(session, fresh.version, transfer, 'draft-transfer');
    assert.equal(transferDraft.stage, 'confirm_transfer');
    assert.equal(transferDraft.trace, null);
    assert.equal(transferDraft.summary, null);
    const completed = await submit(session, transferDraft.version, 'yes', 'confirm-transfer');
    assert.equal(completed.stage, 'complete');
    assert.equal(completed.lessonId, id);
    assert.equal(completed.languageId, lessonLanguages[id]);
    assert.equal(completed.summary.initialCorrect, false);
    assert.equal(completed.summary.transferCorrect, true);
    assert.equal(compactOutput(completed.trace.frames), lesson.transferOutput);
    assert.ok(completed.summary.reflection);
    assert.ok(completed.summary.reviewNote);
  });
}

function compactOutput(frames) {
  return String(frames.at(-1).output).replace(/\s/g, '').replace(/px$/, '');
}

test('reverse viva requires a causal correction and accepts mutation without freezing',async()=>{
  const session=await createSession('teach-coach');
  assert.equal(session.kind,'reverse-viva');
  assert.match(session.challenge,/const freezes/);
  const verdict=await submit(session,session.version,'the coach is wrong','verdict-only');
  assert.equal(verdict.stage,'predict');
  assert.equal(verdict.trace,null);
  const correction=await submit(session,verdict.version,'two because const does not freeze the array and allows mutation','correction');
  assert.equal(correction.stage,'confirm');
  assert.equal(correction.trace,null);
  const revealed=await submit(session,correction.version,'haan','correction-confirmed');
  assert.equal(revealed.trace.evidence.outputCorrect,true);
  assert.equal(revealed.trace.evidence.reasonCorrect,true);
  const comparison=await submit(session,revealed.version,'try reassignment with let','replace');
  const fresh=await submit(session,comparison.version,'next','fresh');
  const wrongRule=await submit(session,fresh.version,'one because const does not prevent reassignment','wrong-rule');
  assert.equal(wrongRule.stage,'confirm_transfer');
  const complete=await submit(session,wrongRule.version,'haan','wrong-rule-confirmed');
  assert.equal(complete.summary.after.outputCorrect,true);
  assert.equal(complete.summary.after.reasonCorrect,false);
  assert.equal(complete.summary.transferCorrect,false);
});

test('reverse viva clarifies binding-only answers and accepts beginner descriptions of mutation',async()=>{
  const session=await createSession('teach-coach');
  const incomplete=await submit(session,session.version,'two because const cannot be reassigned','binding-only');
  assert.equal(incomplete.stage,'predict');
  assert.equal(incomplete.trace,null);
  assert.match(incomplete.prompt,/push still change/);
  const explanation=await submit(session,incomplete.version,'two because push changes the contents but the variable still points to the same array','plain-explanation');
  assert.equal(explanation.stage,'confirm');
  assert.equal(explanation.trace,null);
  const revealed=await submit(session,explanation.version,'haan','plain-confirmed');
  assert.equal(revealed.trace.evidence.reasonCorrect,true);
  assert.equal(revealed.trace.evidence.outputCorrect,true);
});

function firstRow(frame, name) {
  return frame.edges[frame.names[name]][0];
}

test('a contradictory or unknown idea remains unresolved before any trace is shown', async () => {
  const session = await createSession('range');
  const unknown = await submit(session, session.version, 'four because I have a hunch', 'hunch');
  assert.equal(unknown.stage, 'predict');
  assert.equal(unknown.trace, null);
  assert.equal(unknown.summary, null);
  const disagreement = await submit(
    session, unknown.version, 'four because the stop is included and the stop is excluded', 'contradiction'
  );
  assert.equal(disagreement.stage, 'predict');
  assert.equal(disagreement.trace, null);
  assert.equal(disagreement.summary, null);
});

test('a saved pre-catalog alias session still resumes the prediction it confirmed', async () => {
  const session = await createSession();
  const draft = await submit(session, session.version, copiedListClaim, 'legacy-predict');
  const replay = await submit(session, draft.version, 'yes', 'legacy-confirm');
  assert.equal(replay.stage, 'replay');

  // Reconstruct the state shape written before the lesson catalog was added.
  const db = new DatabaseSync(join(tempDirectory, 'practice.sqlite'));
  try {
    const stored = db.prepare('SELECT state FROM sessions WHERE id = ?').get(session.id);
    const legacy = JSON.parse(stored.state);
    delete legacy.lessonId;
    delete legacy.title;
    delete legacy.concept;
    delete legacy.intervention;
    delete legacy.languageId;
    delete legacy.language;
    delete legacy.extension;
    db.prepare('UPDATE sessions SET state = ? WHERE id = ?').run(JSON.stringify(legacy), session.id);
  } finally {
    db.close();
  }

  const resumed = await getSession(session);
  assert.equal(resumed.lessonId, 'alias');
  assert.equal(resumed.version, replay.version);
  assert.deepEqual(resumed.trace, replay.trace);
  assert.deepEqual(resumed.initialClaim, replay.initialClaim);
  const comparison = await submit(session, resumed.version, 'make it a copy', 'legacy-compare');
  assert.equal(comparison.stage, 'compare');
  assert.equal(comparison.lessonId, 'alias');
});
