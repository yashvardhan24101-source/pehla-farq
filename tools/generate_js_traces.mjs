import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';

const assignmentMisconception = {
  id: 'array-assignment-copies',
  reason: 'Assigning an array to another variable creates a separate array.',
};
const cartPrompt = {
  en: 'How many items are in cart after the push, and why?',
  hinglish: 'Push ke baad cart mein kitne items honge, aur kyun?',
};
const cartCheckpoints = { 1: ['cart'], 2: ['cart', 'backup'], 3: ['cart', 'backup'], 4: ['cart', 'backup'] };

function cartLesson(id, title, assignment, expected, output) {
  return {
    id,
    title,
    source: [
      'const cart = [1];',
      assignment,
      'backup.push(2);',
      'console.log(cart.length);',
    ].join('\n'),
    prompts: cartPrompt,
    checkpoints: [{ line: 3, variable: 'cart', expected }],
    misconceptions: [assignmentMisconception],
    output,
    observe: cartCheckpoints,
  };
}

const lessons = [
  {
    id:'teach-coach',title:'Teach the coach: const is not freeze',
    source:'const queue = ["A"];\nqueue.push("B");\nconsole.log(queue.length);',
    prompts:{en:'What actually prints, and why?',hinglish:'Asal mein kya print hoga, aur kyun?'},
    checkpoints:[{line:2,variable:'queue',expected:['A','B']}],output:'2',observe:{1:['queue'],2:['queue'],3:['queue']},
  },
  {
    id:'teach-coach-compare',title:'A let binding can name a new array',
    source:'let queue = ["A"];\nqueue = ["B", "C"];\nconsole.log(queue.length);',
    prompts:{en:'Which array does queue name now?',hinglish:'Ab queue kaunse array ko refer karta hai?'},
    checkpoints:[{line:2,variable:'queue',expected:['B','C']}],output:'2',observe:{1:['queue'],2:['queue'],3:['queue']},
  },
  {
    id:'teach-coach-transfer',title:'A const reassignment is caught',
    source:'const seats = ["A"];\ntry {\n  seats = ["B", "C"];\n} catch (error) {\n  console.log(seats.length);\n}',
    prompts:{en:'What prints in the catch block, and why?',hinglish:'Catch block mein kya print hoga, aur kyun?'},
    checkpoints:[{line:5,variable:'seats',expected:['A']}],output:'1',observe:{1:['seats'],5:['seats']},
    expectedError:'TypeError',
  },
  cartLesson('js-references', 'JavaScript cart backup', 'const backup = cart;', [1, 2], '2'),
  cartLesson('js-references-compare', 'JavaScript spread copy', 'const backup = [...cart];', [1], '1'),
  {
    id: 'js-references-transfer',
    title: 'An array passed to a function',
    source: [
      'const scores = [6, 8];',
      'function addScore(items) {',
      '  items.push(10);',
      '}',
      'addScore(scores);',
      'console.log(scores.length);',
    ].join('\n'),
    prompts: {
      en: 'What prints after calling addScore, and why?',
      hinglish: 'addScore call ke baad kya print hoga, aur kyun?',
    },
    checkpoints: [{ line: 3, variable: 'scores', expected: [6, 8, 10] }],
    misconceptions: [
      { id: 'parameter-copies-array', reason: 'Passing an array into a function copies its items.' },
    ],
    output: '3',
    observe: { 1: ['scores'], 2: ['scores', 'items'], 3: ['scores', 'items'], 5: ['scores'], 6: ['scores'] },
  },
];

function executeLesson({ observe, ...lesson }) {
  const sourceLines = lesson.source.split('\n');
  const identities = new WeakMap();
  const frames = [];
  const printed = [];
  let caughtError;
  let nextIdentity = 1;

  function record(line, bindings) {
    if (bindings.error) {caughtError=bindings.error.name; delete bindings.error;}
    const variables = {};
    const objects = {};
    const scalars = {};
    const edges = {};

    function snapshot(array) {
      if (!identities.has(array)) identities.set(array, 'list' + nextIdentity++);
      const id = identities.get(array);
      if (Object.hasOwn(objects, id)) return id;
      objects[id] = [];
      for (const [index, item] of array.entries()) {
        if (Array.isArray(item)) {
          const child = snapshot(item);
          (edges[id] ??= {})[index] = child;
          objects[id].push(objects[child]);
        } else {
          objects[id].push(item);
        }
      }
      return id;
    }

    for (const [name, value] of Object.entries(bindings)) {
      if (Array.isArray(value)) variables[name] = snapshot(value);
      else scalars[name] = value;
    }
    const frame = { line, source: sourceLines[line - 1], variables, objects, output: printed.join('\n') };
    if (Object.keys(edges).length) frame.edges = edges;
    if (Object.keys(scalars).length) frame.scalars = scalars;
    frames.push(frame);
  }

  // Execute only the fixed lesson source. Record runtime values at scoped
  // checkpoints, including function entry and statements inside the function.
  const instrumented = sourceLines.flatMap((source, index) => {
    const line = index + 1;
    const names = observe[line];
    return names ? [source, '__trace(' + line + ', {' + names.join(', ') + '});'] : [source];
  }).join('\n');
  const traced = lesson.expectedError ? instrumented.replace('__trace(5, {seats});','__trace(5, {seats, error});') : instrumented;
  const script = new Script(traced, { filename: lesson.id + '.js' });
  script.runInNewContext({
    __trace: record,
    console: { log: (...values) => printed.push(values.join(' ')) },
  }, { timeout: 1_000 });

  assert.equal(printed.join('\n'), lesson.output, lesson.id + ': Node output');
  if (lesson.expectedError) assert.equal(caughtError,lesson.expectedError,lesson.id + ': caught native error');
  for (const { line, variable, expected } of lesson.checkpoints) {
    const frame = frames.find((candidate) => candidate.line === line);
    const actual = frame.objects[frame.variables[variable]] ?? frame.scalars?.[variable];
    assert.deepEqual(actual, expected, lesson.id + ': ' + variable + ' at line ' + line);
  }
  return { ...lesson, trace: frames };
}

const destination = new URL('../lessons/', import.meta.url);
mkdirSync(destination, { recursive: true });
for (const lesson of lessons) {
  const verified = executeLesson(lesson);
  writeFileSync(new URL(lesson.id + '.json', destination), JSON.stringify(verified, null, 2) + '\n');
}
