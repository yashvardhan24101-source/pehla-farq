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

function statedConfidence(text) {
  if (/not (?:too |very )?(?:sure|confident)|guessing|im guessing|sure nahi|pakka nahi|यकीन नहीं/u.test(text)) return 'unsure';
  if (/fairly sure|somewhat confident|pretty sure|thoda sure/u.test(text)) return 'somewhat sure';
  if (/im sure|i am sure|im confident|i am confident|bilkul sure|pakka hai|पूरा यकीन/u.test(text)) return 'sure';
  return null;
}

function parsePrediction(raw, previous, classifier = classifyReason) {
  const text = normalize(raw);
  const prediction = text.split(causalMarker)[0];
  const values = numbersIn(prediction);
  const reason = classifier(text);
  const corrected = /\b(?:no|sorry|actually|correction|nahi|nahin|nhi)\b|नहीं/u.test(prediction);
  const count = values.length === 1 || (values.length > 1 && corrected)
    ? values.at(-1) : values.length === 0 ? (previous?.count ?? null) : null;
  return {
    count,
    reason: reason === 'unclear' && previous?.reason && values.length && !/because|kyunki|क्योंकि/.test(text)
      ? previous.reason : reason,
    confidence:statedConfidence(text) ?? previous?.confidence ?? null,quote:raw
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
    reasonProvided: reasonProvided || Boolean(prior?.reasonProvided),
    confidence:statedConfidence(text) ?? previous?.confidence ?? null,quote:raw};
}

const yes = /^(?:yes|yep|yeah|ok|okay|confirm|correct|sahi|bilkul|haan|han|ha|हाँ|हां|सही)(?: (?:please|it|that is correct|thats right|sahi hai|ji|hai|है))?$/u;
const no = /^(?:no|nope|change|correct it|nahi|nahin|galat|नहीं|गलत)$/u;
const advance = /\b(?:next|continue|transfer|ready|aage|agla|chalo|compare|copy|try|replay|show)\b|आगे|अगला|कॉपी/u;
const declines = /\b(?:not|no|stop|wait|dont|nahi|nahin|nhi)\b|नहीं|रुको/u;
const reasons = {alias:'both names refer to the same list', copy:'assignment makes a separate copy', append_only:'appending to backup changes only backup'};
const lines = lesson => Array.isArray(lesson.source) ? lesson.source : lesson.source.trimEnd().split(/\r?\n/);
const frames = lesson => lesson.trace.map(frame => ({...frame, names:frame.variables}));

const units = {
  alias:{
    title:'Cart backup', description:'Follow two names through a shopping-cart update.', concept:'List references',
    intervention:'Make it a copy', question:'After backup.append(2), how many items are in cart, and why? Hindi, English ya Hinglish mein batao.',
    reviewNote:'Use the identity of the list to explain which names can observe a mutation.',
    reflection:'If two names show equal values, how could you tell whether they refer to the same list?'
  },
  loops:{
    title:'The missing readings', description:'Track a list of readings through a loop.', concept:'Loop state',
    intervention:'Move the reset outside the loop',
    question:'How many readings are in samples when the loop finishes? Tell me why.',
    reasonQuestion:'Does samples start fresh on each iteration or carry the earlier readings?',
    askTransfer:'What final total does this fresh loop print, and why?',
    transferReasonQuestion:'Does total carry a value from the previous iteration?',
    reasons:{reset:'the accumulator resets on each iteration',carry:'the accumulator carries the previous values'},
    before:'reset',after:'reset',contrast:'Move the initialization above the loop. Both readings now survive.',
    reviewNote:'Track the accumulator immediately before and after its initialization on each iteration.',
    reflection:'Which line would you move if the next reading should build on the previous one?'
  },
  range:{
    title:'Which benches get a visit?', description:'Predict the visits made by a Python range.',concept:'Range boundaries',
    intervention:'Include the stop',
    question:'How many benches are in visits at the end, and why?',
    reasonQuestion:'Does this range include its stop value or stop before it?',
    askTransfer:'How many values does this stepped range produce, and why?',
    transferReasonQuestion:'How do the step and the stop affect the number of visits?',
    reasons:{exclusive:'range stops before its endpoint',inclusive:'range includes its endpoint',stepped:'the step skips values and the stop is excluded',step_only:'the step skips values'},
    before:'exclusive',after:'stepped',contrast:'Increasing the stop by one includes bench 4. See the extra loop iteration.',
    reviewNote:'Write the starting value, then add the step while the next value still lies before the stop.',
    reflection:'With a positive step, what should happen when the next value is exactly the stop?'
  },
  nested:{
    title:'The backup changed',description:'Trace an update inside a nested list.',concept:'Shallow copies',
    intervention:'Copy each row',
    question:'After the append, how many values are in readings[0], and why?',
    reasonQuestion:'Does the backup share its inner rows, or did each row get copied?',
    askTransfer:'After the row replacement, how many values remain in the original first row, and why?',
    transferReasonQuestion:'Does replacing one slot in an outer copy mutate the original inner list?',
    reasons:{shared_inner:'both outer lists share their inner rows',copied_inner:'the inner rows were copied as well',
      outer_replacement:'replacing a row changes only the separate outer copy',shared_replace:'replacing the slot in the outer copy also replaces the original row'},
    before:'shared_inner',after:'outer_replacement',contrast:'Copy each row too. Appending to the backup row now leaves the original row alone.',
    reviewNote:'Distinguish changing a shared row from replacing a slot in an independently copied outer list.',
    reflection:'What would change if you appended to a shared row instead of replacing that row?'
  }
};

export const lessonCatalog = Object.entries(units).map(([id,{title,description,concept,intervention}]) =>
  ({id,title,description,concept,intervention}));

export function withLessonMetadata(state) {
  const lessonId = state.lessonId ?? 'alias';
  const {title,concept,intervention} = units[lessonId];
  return {lessonId,title,concept,intervention,...state};
}

export function createLesson(lessons,lessonId = 'alias') {
  if (!Object.hasOwn(units,lessonId)) throw new RangeError('Unknown lesson ID.');
  const prompt = units[lessonId].question;
  return withLessonMetadata({lessonId,stage:'predict',prompt,claim:null,initialClaim:null,transferClaim:null,trace:null,summary:null,
    code:lines(lessons[lessonId]),history:[{role:'coach',text:prompt}]});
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
    trace:{mode:'alias',line,focusIndex:snapshot.findIndex(frame => frame.line === line),frames:snapshot,evidence:{bindingLine:binding.line,shared,observationLine:postAppend.line,
      cart:observed,outputCorrect:claim.count === observed.length,reasonCorrect:shared === expectedShared}}});
}

function transferReply(state, raw) {
  const claim = parseTransfer(raw, state.transferClaim);
  if (!claim.values) return reply(state,raw,'Say the two printed values in order: scores first, then working.',{stage:'transfer',transferClaim:claim,claim});
  if (!claim.reasonProvided) return reply(state,raw,`I heard ${claim.values.join(' and ')}. Tell me why those values will print.`,{stage:'transfer',transferClaim:claim,claim});
  return reply(state,raw,`I heard ${claim.values.join(' then ')}. Your words: “${claim.quote}”. Confirm with haan, or correct your answer.`,{stage:'confirm_transfer',transferClaim:claim,claim});
}

// These small lesson-scoped vocabularies give the app a useful, bounded set
// of possible explanations to confirm. Unrecognized speech requests another
// explanation rather than awarding a score based on keywords alone.
function unitReason(id, text, transfer) {
  if (id === 'loops') {
    if (/doesnt reset|does not reset|never reset|not reset|reset (?:nahi|nahin|nhi)|doesn.t start fresh/u.test(text)) return 'carry';
    if (/reset|start(?:s)? (?:again|fresh|at zero|at 0|from scratch)|cleared|reinitial|empty (?:list|each)|only (?:the )?last|only (?:the )?final|har baar.*(?:khali|zero|shuru|dobara|dubara|nayi)|har iteration.*(?:zero|khali|nayi)|खाली|हर बार.*(?:शून्य|नई)/u.test(text)) return 'reset';
    if (/accumulat|carry|carries|survive|keeps|persist|across iteration|add(?:s)? up|sum of|kept|never cleared|purane|pichhl|pehle wale|जुड़/u.test(text)) return 'carry';
  }
  if (id === 'range') {
    const excludes = /exclud|exclusiv|stops? before|ends? before|short of|(?:doesnt|does not|not|never) includ|not (?:part|counted|visited|reached|taken)|include (?:nahi|nahin|nhi)|last se pehle|shamil nahi|शामिल नहीं|से पहले/u.test(text);
    const includes = /includ|inclusiv|through the end|end (?:tak|bhi)|last (?:tak|bhi)|शामिल|तक जाता/u.test(text);
    const deniesExclusion = /(?:not|never|isnt) (?:excluded|exclusive)|exclude (?:nahi|nahin|nhi)/u.test(text);
    const step = /step|skip|stride|jump|by (?:2|two)|every (?:second|other)|alternate|even|do do|दो दो|कदम/u.test(text);
    if (/(?:included|inclusive).*?(?:and|but|aur).*?(?:excluded|exclusive)|(?:excluded|exclusive).*?(?:and|but|aur).*?(?:included|inclusive)/u.test(text)) return 'unclear';
    if (deniesExclusion) return 'inclusive';
    if (excludes) return transfer && step ? 'stepped' : 'exclusive';
    if (includes) return 'inclusive';
    if (step) return 'step_only';
  }
  if (id === 'nested') {
    const separate = /deep cop|copie[ds].*(?:each|inner|row)|cop(?:y|ies).*duplicat|inner.*(?:copied|independent|separate)|rows?.*(?:duplicat|independent)|(?:har|andar).*copy|अलग/u.test(text);
    const share = /shar|same (?:inner|row|list)|shallow|only (?:the )?outer|sirf (?:bahar|outer)|andar.*(?:same|wahi)|एक ही/u.test(text);
    const deniedShare = /(?:not|never|isnt|arent) (?:a |the )?(?:shared|same)|(?:doesnt|does not) share|(?:shared|same) (?:nahi|nahin|nhi)/u.test(text);
    const replace = /replac|reassign|rebind|rebound|new row|nayi row|naya row|badal|बदल/u.test(text);
    const alone = /only (?:the )?(?:outer|copy|draft|backup|copied)|separate outer|outer copy|original.*(?:unchanged|alone|same|intact)|(?:doesnt|does not|cannot) (?:change|affect|mutate) (?:the )?original|sirf draft|original.*nahi/u.test(text);
    if (transfer && replace && alone && !/also (?:changes|replaces|updates) (?:the )?original/u.test(text)) return 'outer_replacement';
    if (transfer && replace && /both|also|original (?:changes|updates)|dono/u.test(text)) return 'shared_replace';
    if (deniedShare) return 'copied_inner';
    if (share) return 'shared_inner';
    if (separate) return 'copied_inner';
  }
  return 'unclear';
}

function numericLessonReply(state, raw, transfer) {
  const unit = units[state.lessonId];
  const previous = transfer ? state.transferClaim : state.claim;
  const claim = parsePrediction(raw,previous,text => unitReason(state.lessonId,text,transfer));
  const pending = transfer ? 'transfer' : 'predict';
  const updates = {stage:pending,claim};
  if (transfer) updates.transferClaim = claim;
  if (claim.count === null) return reply(state,raw,'Say one number for your prediction, then tell me why.',updates);
  if (claim.reason === 'unclear') {
    const question = transfer ? unit.transferReasonQuestion : unit.reasonQuestion;
    return reply(state,raw,`I heard ${claim.count}. ${question}`,updates);
  }
  updates.stage = transfer ? 'confirm_transfer' : 'confirm';
  return reply(state,raw,`You predict ${claim.count} because ${unit.reasons[claim.reason]}. Sahi samjha? Say haan, or correct it.`,updates);
}

function targetValue(lesson) {
  const printed = JSON.parse(lesson.output);
  return Array.isArray(printed) ? printed.length : printed;
}

function lessonEvidence(lesson,id,reasonCorrect) {
  const trace = frames(lesson);
  if (reasonCorrect && id !== 'range') {
    const index = trace.findLastIndex(frame => frame.line === 3);
    const variable = id === 'nested' ? 'readings' : 'samples';
    const frame = trace[index];
    return {focusIndex:index,line:frame.line,variable,observed:frame.objects[frame.names[variable]],
      fact:id === 'nested' ? 'Line 3 appends a second value to the shared first row.'
        : 'After the final append, samples contains the last reading.'};
  }
  if (id === 'loops') {
    const resets = trace.map((frame,index) => ({frame,index})).filter(({frame}) => frame.line === 2);
    const {index,frame} = resets[1];
    return {focusIndex:index,line:frame.line,fact:'At the second reset, the earlier reading disappears.',
      variable:'samples',observed:frame.objects[frame.names.samples]};
  }
  if (id === 'nested') {
    const index = trace.findIndex(frame => frame.line === 2);
    const frame = trace[index];
    const firstRow = name => frame.edges?.[frame.names[name]]?.[0];
    return {focusIndex:index,line:frame.line,fact:'The outer lists are distinct, but their first entries still refer to the same row.',
      variable:'readings',originalRow:firstRow('readings'),backupRow:firstRow('backup')};
  }
  const frame = trace.at(-1);
  return {focusIndex:trace.length-1,line:frame.line,fact:'The loop has finished. The stop value never appeared in visits.',
    variable:'visits',observed:frame.objects[frame.names.visits]};
}

function numericTurn(state,raw,lessons) {
  const unit = units[state.lessonId];
  const initial = lessons[state.lessonId];
  const comparison = lessons[state.lessonId+'-compare'];
  const transfer = lessons[state.lessonId+'-transfer'];
  const command = normalize(raw);
  switch (state.stage) {
    case 'predict': return numericLessonReply(state,raw,false);
    case 'confirm': {
      if (no.test(command)) return reply(state,raw,'Say the corrected number and your reason.',{stage:'predict',claim:null});
      if (!yes.test(command)) return numericLessonReply(state,raw,false);
      const claim = state.claim;
      const observed = targetValue(initial);
      const evidence = {...lessonEvidence(initial,state.lessonId,claim.reason === unit.before),outputCorrect:claim.count === observed,
        reasonCorrect:claim.reason === unit.before};
      const prompt = `${evidence.fact} Python prints ${initial.output}. Say “${unit.intervention}” to try the change.`;
      return reply(state,raw,prompt,{stage:'replay',initialClaim:claim,
        trace:{mode:'original',line:evidence.line,focusIndex:evidence.focusIndex,frames:frames(initial),evidence}});
    }
    case 'replay': {
      const requested = advance.test(command) || /\b(?:move|outside|include|extend|stop value|copy every|bahar)\b|बाहर/u.test(command);
      const commandWords = state.lessonId === 'range' ? command.replace(/\bthe stop\b/g,'the endpoint') : command;
      if (!requested || declines.test(commandWords)) return reply(state,raw,`Say “${unit.intervention}” to compare the two runs.`);
      return reply(state,raw,`${unit.contrast} Original: ${initial.output}. Changed: ${comparison.output}. Say “next” to try a fresh problem.`,
        {stage:'compare',code:lines(comparison),trace:{mode:'comparison',line:initial.trace.at(-1).line,
          focusIndex:initial.trace.length-1,comparisonFocusIndex:comparison.trace.length-1,source:lines(initial),comparisonSource:lines(comparison),
          frames:frames(initial),comparison:frames(comparison)}});
    }
    case 'compare':
      if (!advance.test(command) || declines.test(command)) return reply(state,raw,'Say “next” for a fresh problem.');
      return reply(state,raw,unit.askTransfer,{stage:'transfer',code:lines(transfer),trace:null,claim:null});
    case 'transfer': return numericLessonReply(state,raw,true);
    case 'confirm_transfer': {
      if (no.test(command)) return reply(state,raw,'Say the corrected number and your reason.',{stage:'transfer',claim:null,transferClaim:null});
      if (!yes.test(command)) return numericLessonReply(state,raw,true);
      const before = {outputCorrect:state.initialClaim.count===targetValue(initial),reasonCorrect:state.initialClaim.reason===unit.before};
      const after = {outputCorrect:state.transferClaim.count===targetValue(transfer),reasonCorrect:state.transferClaim.reason===unit.after};
      const summary = {before,after,initialCorrect:before.outputCorrect && before.reasonCorrect,transferCorrect:after.outputCorrect && after.reasonCorrect,
        reasonCorrect:after.reasonCorrect,misconception:before.reasonCorrect ? null : unit.reasons[state.initialClaim.reason],
        reviewNote:unit.reviewNote,reflection:unit.reflection};
      const prompt = `Python prints ${transfer.output}. ${unit.reviewNote}`;
      return reply(state,raw,prompt,{stage:'complete',summary,trace:{mode:'transfer',line:transfer.trace.at(-1).line,frames:frames(transfer)}});
    }
    default: throw new Error('Session is already complete');
  }
}

export function applyTurn(stored, text, lessons) {
  const state = withLessonMetadata(stored);
  const raw = text.trim();
  if (state.lessonId !== 'alias') return numericTurn(state,raw,lessons);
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
        {stage:'compare',code:lines(lessons.copy),trace:{mode:'comparison',line:3,focusIndex:2,comparisonFocusIndex:2,
          source:lines(lessons.alias),comparisonSource:lines(lessons.copy),frames:frames(lessons.alias),comparison:frames(lessons.copy)}});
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
        transferCorrect:after.outputCorrect && after.reasonCorrect,reasonCorrect:after.reasonCorrect,
        misconception:before.reasonCorrect ? null : reasons[state.initialClaim.reason],
        reviewNote:units.alias.reviewNote,reflection:units.alias.reflection};
      const prompt = `${summary.transferCorrect ? 'Your prediction and explanation match the trace.' : 'The trace prints 8, then 9.'} Changing working[0] changes the shared list. Assigning [9] makes working refer to a new list. Scores keeps 8.`;
      return reply(state,raw,prompt,{stage:'complete',summary,trace:{mode:'transfer',line:5,frames:frames(lessons.transfer)}});
    }
    default: throw new Error('Session is already complete');
  }
}
