const numerals = new Map(Object.entries({
  zero: 0, shunya: 0, शून्य: 0, one: 1, ek: 1, एक: 1,
  two: 2, do: 2, doh: 2, दो: 2, three: 3, teen: 3, तीन: 3,
  four: 4, chaar: 4, चार: 4, five: 5, paanch: 5, पाँच: 5, पांच: 5,
  six: 6, chhe: 6, छह: 6, seven: 7, saat: 7, सात: 7,
  eight: 8, aath: 8, आठ: 8, nine: 9, nau: 9, नौ: 9,
  ten: 10, das: 10, दस: 10
}));

function normalize(text) {
  return text.toLowerCase().normalize('NFKC')
    .replace(/[०-९]/g, digit => String('०१२३४५६७८९'.indexOf(digit)))
    .replace(/[’']/g, '').replace(/[^\p{L}\p{M}\d]+/gu, ' ').trim();
}

function numbersIn(text) {
  // An English "do" in "I do think" is different from the Hindi count "do".
  const words = text.replace(/\bi do (think|believe|expect|know)\b/g, 'i $1').split(/\s+/);
  return words.flatMap(word => {
    if (/^\d{1,4}$/.test(word)) return [Number(word)];
    return numerals.has(word) ? [numerals.get(word)] : [];
  });
}

function classifyReason(text) {
  const deniesCopy = /(?:no|not|never|doesnt|didnt|isnt) (?:a |make a |create a )?(?:separate |new )?copy|(?:copy|कॉपी) (?:is )?(?:not|nahi|nahin|nhi|नहीं)|(?:nahi|nahin|नहीं) (?:bani )?copy/u.test(text);
  const separate = /\b(?:copy|copied|copies|duplicate|separate|independent|alag)\b|अलग|कॉपी/u.test(text);
  const shared = /\b(?:alias|aliased|shared|same (?:list|object|reference|memory)|same hi|ek hi|dono (?:same|ek)|points? to (?:the )?(?:same|cart)|refers? to (?:the )?(?:same|cart))\b|एक ही|सेम लिस्ट|साझा/u.test(text);
  const deniesShared = /(?:not|never|isnt|arent) (?:the |a )?(?:shared|same)|(?:same|shared|ek hi) (?:list )?(?:nahi|nahin|nhi|नहीं)/u.test(text);
  if (deniesCopy && deniesShared) return 'unclear';
  if (deniesCopy) return 'alias';
  if (deniesShared) return 'copy';
  if (separate && shared) return 'unclear';
  if (separate) return 'copy';
  if (shared) return 'alias';
  if (/only (?:backup|to backup)|backup (?:only|pe|par|में ही)|sirf backup|सिर्फ बैकअप/u.test(text)) return 'append_only';
  return 'unclear';
}

const causalMarker = /\b(?:because|kyunki|kyonki|since|as the)\b|क्योंकि/u;

function parsePrediction(raw, previous) {
  const text = normalize(raw);
  const prediction = text.split(causalMarker)[0];
  const values = numbersIn(prediction);
  const reason = classifyReason(text);
  const corrected = /\b(?:no|sorry|actually|correction|nahi|nahin|nhi)\b|नहीं/u.test(prediction);
  const count = values.length === 1 || (values.length > 1 && corrected)
    ? values.at(-1) : values.length === 0 ? (previous?.count ?? null) : null;
  return {
    count,
    reason: reason === 'unclear' && previous?.reason && values.length && !/because|kyunki|क्योंकि/.test(text)
      ? previous.reason : reason,
    quote: raw
  };
}

function parseTransfer(raw, previous) {
  const text = normalize(raw);
  // An explanation may also mention the numeric values. Prioritize the spoken
  // prediction before the reason so repeated values do not count a second time.
  let prediction = text.split(causalMarker)[0];
  // Stop at the explanation's first labelled line. Both "on line three" and
  // "line 3" are common ways to start explaining a previously spoken pair.
  const bySentence = raw.split(/[.;!?।]/u)[0];
  if (numbersIn(normalize(bySentence)).length === 2) prediction = normalize(bySentence);
  prediction = prediction.split(/\b(?:sorry|actually|correction)\b/u).at(-1)
    .replace(/\bline (?:\d+|one|two|three|four|five|ek|do|teen|chaar|paanch)\b/gu,'');
  const values = numbersIn(prediction);
  const pair = values.length === 2 ? values : values.length === 0 ? previous?.values ?? null : null;
  const shared = /\b(?:shared|mutat\w*|same list|same object|ek hi|dono|in place)\b|एक ही|दोनों|बदला/u.test(text)
    && !/(?:not|never|isnt|wasnt|dont|doesnt) (?:a |the )?(?:shared|mutat|same|affect)|(?:shared|same list|mutate) (?:nahi|nahin|नहीं)/u.test(text);
  const rebound = /\b(?:rebind\w*|rebound|reassign\w*|new list|different list|alag|nayi|nai list|naya)\b|नई|नयी|अलग/u.test(text)
    && !/(?:not|never|isnt|wasnt|dont|doesnt) (?:a |the )?(?:rebind|rebound|reassign|new|point|different)|(?:rebind|rebound|nayi list) (?:nahi|nahin|नहीं)/u.test(text);
  const prior = values.length && !/(?:because|kyunki|क्योंकि|since)/u.test(text) ? previous : null;
  const reasonProvided = shared || rebound || /\b(?:because|kyunki|kyonki|since|copy|copies|original|always)\b|क्योंकि/u.test(text) && text.split(/\s+/).length >= 4;
  return {values: pair, shared: shared || Boolean(prior?.shared), rebound: rebound || Boolean(prior?.rebound),
    reasonProvided: reasonProvided || Boolean(prior?.reasonProvided), quote: raw};
}

const yes = /^(?:yes|yep|yeah|ok|okay|confirm|correct|sahi|bilkul|haan|han|ha|हाँ|हां|सही)(?: (?:please|it|that is correct|thats right|sahi hai|ji|hai|है))?$/u;
const no = /^(?:no|nope|change|correct it|nahi|nahin|galat|नहीं|गलत)$/u;
const advance = /\b(?:next|continue|transfer|ready|aage|agla|chalo|compare|copy|try|replay|show)\b|आगे|अगला|कॉपी/u;
const declines = /\b(?:not|no|stop|wait|dont|nahi|nahin|nhi)\b|नहीं|रुको/u;
const reasons = {alias:'both names refer to the same list', copy:'assignment makes a separate copy', append_only:'appending to backup changes only backup'};
const lines = lesson => Array.isArray(lesson.source) ? lesson.source : lesson.source.trimEnd().split(/\r?\n/);
const frames = lesson => lesson.trace.map(frame => ({...frame, names:frame.variables}));

export function createLesson(lessons) {
  const prompt = 'After backup.append(2), how many items are in cart, and why? Hindi, English ya Hinglish mein batao.';
  return {stage:'predict',prompt,claim:null,initialClaim:null,transferClaim:null,trace:null,summary:null,
    code:lines(lessons.alias),history:[{role:'coach',text:prompt}]};
}

function reply(state, raw, prompt, updates = {}) {
  return {...state,...updates,prompt,history:[...state.history,{role:'learner',text:raw},{role:'coach',text:prompt}]};
}

function predictionReply(state, raw) {
  const claim = parsePrediction(raw, state.claim);
  if (claim.count === null) return reply(state,raw,'Cart mein kitne items? Please give one predicted count.',{stage:'predict',claim});
  if (claim.reason === 'unclear') return reply(state,raw,`I heard ${claim.count}. Why? Does backup refer to the same list, or a separate copy?`,{stage:'predict',claim});
  return reply(state,raw,`I heard ${claim.count} in cart because ${reasons[claim.reason]}. Sahi samjha? Say haan, or correct it.`,{stage:'confirm',claim});
}

function reveal(state, raw, lessons) {
  const claim = state.claim;
  const snapshot = frames(lessons.alias);
  // A prediction about object identity is testable as soon as both names
  // exist. A prediction about cart length is testable at the specified checkpoint.
  const binding = snapshot.find(frame => frame.names.backup !== undefined);
  const checkpoint = lessons.alias.checkpoints.find(point => point.variable === 'cart');
  const postAppend = snapshot.find(frame => frame.line === checkpoint.line);
  const observed = postAppend.objects[postAppend.names.cart];
  const shared = binding.names.backup === binding.names.cart;
  const expectedShared = claim.reason === 'alias';
  const correct = shared === expectedShared && claim.count === observed.length;
  const line = claim.reason === 'copy' && shared ? binding.line : postAppend.line;
  const fact = line === binding.line ? `Line ${line} binds backup to the same list as cart.`
    : `Line ${line} appends to the list that both names refer to.`;
  const prompt = `${correct ? 'Your explanation matches Python.' : 'Let’s check your prediction.'} ${fact} After the append on line ${postAppend.line}, cart has ${observed.length} items. Say “make it a copy” to change line ${binding.line} and compare.`;
  return reply(state,raw,prompt,{stage:'replay',initialClaim:claim,
    trace:{mode:'alias',line,frames:snapshot,evidence:{bindingLine:binding.line,shared,observationLine:postAppend.line,
      cart:observed,outputCorrect:claim.count === observed.length,reasonCorrect:shared === expectedShared}}});
}

function transferReply(state, raw) {
  const claim = parseTransfer(raw, state.transferClaim);
  if (!claim.values) return reply(state,raw,'Say the two printed values in order: scores first, then working.',{stage:'transfer',transferClaim:claim,claim});
  if (!claim.reasonProvided) return reply(state,raw,`I heard ${claim.values.join(' and ')}. Tell me why those values will print.`,{stage:'transfer',transferClaim:claim,claim});
  return reply(state,raw,`I heard ${claim.values.join(' then ')}. Your words: “${claim.quote}”. Confirm with haan, or correct your answer.`,{stage:'confirm_transfer',transferClaim:claim,claim});
}

export function applyTurn(state, text, lessons) {
  const raw = text.trim();
  const command = normalize(raw);
  switch (state.stage) {
    case 'predict': return predictionReply(state,raw);
    case 'confirm':
      if (yes.test(command)) return reveal(state,raw,lessons);
      if (no.test(command)) return reply(state,raw,'Tell me the corrected count and why.',{stage:'predict',claim:null});
      return predictionReply(state,raw);
    case 'replay':
      if (!advance.test(command) || declines.test(command)) return reply(state,raw,'Say “make it a copy” to try backup = cart.copy().');
      return reply(state,raw,'Line 2 now gives backup its own list. After append, cart has one item, backup has two. Say “next” to try a fresh problem.',
        {stage:'compare',code:lines(lessons.copy),trace:{mode:'comparison',line:3,frames:frames(lessons.alias),comparison:frames(lessons.copy)}});
    case 'compare':
      if (!advance.test(command) || declines.test(command)) return reply(state,raw,'Say “next” for a fresh problem.');
      return reply(state,raw,'Fresh problem. What two values will print, and why? Predict both before we run it.',
        {stage:'transfer',code:lines(lessons.transfer),claim:null,trace:null});
    case 'transfer': return transferReply(state,raw);
    case 'confirm_transfer': {
      if (no.test(command)) return reply(state,raw,'Tell me your corrected values and reason.',{stage:'transfer',transferClaim:null,claim:null});
      if (!yes.test(command)) return transferReply(state,raw);
      const claim = state.transferClaim;
      const initialCount = lessons.alias.checkpoints.find(point => point.variable === 'cart').expected.length;
      const output = lessons.transfer.output.trim().split(/\s+/).map(Number);
      const before = {outputCorrect:state.initialClaim.count === initialCount,reasonCorrect:state.initialClaim.reason === 'alias'};
      const after = {outputCorrect:output.length === claim.values.length && output.every((value,i) => value === claim.values[i]),reasonCorrect:claim.shared && claim.rebound};
      const summary = {before,after,initialCorrect:before.outputCorrect && before.reasonCorrect,
        transferCorrect:after.outputCorrect && after.reasonCorrect,reasonCorrect:after.reasonCorrect};
      const prompt = `${summary.transferCorrect ? 'Your prediction and explanation match the trace.' : 'The trace prints 8, then 9.'} Changing working[0] changes the shared list. Assigning [9] makes working refer to a new list. Scores keeps 8.`;
      return reply(state,raw,prompt,{stage:'complete',summary,trace:{mode:'transfer',line:5,frames:frames(lessons.transfer)}});
    }
    default: throw new Error('Session is already complete');
  }
}
