import {diagnosisFor,replayCommand,relatedLessons} from './learning-evidence.mjs';
import {initStudentHub} from './student-hub.mjs';
import {initDoubtClinic} from './doubt-clinic.mjs';
import {createVoiceViva} from './voice-viva.mjs';
import {createPilotEvidence} from './pilot-evidence.mjs';
import {initInterface} from './interface.mjs';
const $ = selector => document.querySelector(selector);
const form = $('#answer-form');
const answer = $('#answer');
let session;
let credentials;
let busy = false;
let recognition;
let recording = false;
let recordingGeneration = 0;
let pauseTimer;
let step = 0;
let lastTrace;
let readAloud = false;
let pendingTurn;
let presentedPhase;
const storageKey = 'pehla-farq-session-v1';
let catalog = [];
let studentHub;
let doubtClinic;
let voiceViva;
let pilotSessionId;
const pilot=createPilotEvidence({storage:{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)}});
let catalogRequest;
let catalogUpdated = 0;
let selectedLesson = 'alias';
let selectedLanguage = 'all';
let inputMode = 'browser';
let vivaMode = false;
let vivaDeadline;
let vivaInterval;
let savedStatus = 'Progress saved';
const journalKey = 'pehla-farq-journal-v1';
let journal = [];
try {journal = JSON.parse(localStorage.getItem(journalKey) || '[]');} catch {}
if (!Array.isArray(journal)) journal = [];

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}

function highlight(source) {
  return escapeHTML(source).replace(/\b(def|return|print|len|for|in|range|import|from|const|let|function|void|auto|int|vector|include|std)\b/g, '<span class="keyword">$1</span>')
    .replace(/\b(\d+)\b/g, '<span class="num">$1</span>')
    .replace(/\b(append|copy|push|push_back|size|log)\b/g, '<span class="fn">$1</span>');
}

function localize(text) {
  if ($('#language').value !== 'hi') return text;
  return text
    .replace('After backup.append(2), how many items are in cart, and why? Hindi, English ya Hinglish mein batao.', 'backup.append(2) ke baad cart mein kitne items honge, aur kyun? Apna prediction batao.')
    .replace('Fresh problem. What two values will print, and why? Predict both before we run it.', 'Naya example. Kaunse do values print honge, aur kyun? Run karne se pehle dono predict karo.')
    .replace('Tell me the corrected count and why.', 'Sahi count aur uska reason batao.')
    .replace('Say the two printed values in order: scores first, then working.', 'Dono printed values order mein batao. Pehle scores, phir working.')
    .replace('Tell me your corrected values and reason.', 'Apne sahi values aur reason batao.')
    .replace('Your explanation matches Python.', 'Tumhara explanation Python se match karta hai.')
    .replace('Let’s check your prediction.', 'Chalo apna prediction check karte hain.')
    .replace('How many readings are in samples when the loop finishes? Tell me why.', 'Loop khatam hone par samples mein kitni readings hongi, aur kyun?')
    .replace('How many benches are in visits at the end, and why?', 'Aakhir mein visits mein kitne benches honge, aur kyun?')
    .replace('After the append, how many values are in readings[0], and why?', 'Append ke baad readings[0] mein kitne values honge, aur kyun?')
    .replace('Does samples start fresh on each iteration or carry the earlier readings?', 'Kya samples har iteration mein fresh banta hai, ya purani readings carry karta hai?')
    .replace('Does this range include its stop value or stop before it?', 'Kya range mein stop value bhi aati hai, ya range usse pehle rukta hai?')
    .replace('Does the backup share its inner rows, or did each row get copied?', 'Kya backup inner rows share karta hai, ya har row ki alag copy banti hai?')
    .replace('What final total does this fresh loop print, and why?', 'Is naye loop ka final total kya print hoga, aur kyun?')
    .replace('How many values does this stepped range produce, and why?', 'Step wale is range mein kitne values aayenge, aur kyun?')
    .replace('After the row replacement, how many values remain in the original first row, and why?', 'Row replace karne ke baad original first row mein kitne values rahenge, aur kyun?');
}

function voiceStatus(text, error = false) {
  $('#voice-status').textContent = text;
  $('#voice-status').classList.toggle('error', error);
}

function speak(text) {
  if(voiceViva?.isActive())voiceViva.pause('Voice Viva paused for manual spoken prompts.');
  if (!readAloud || !('speechSynthesis' in window)) return;
  studentHub?.stopVoice();
  stopRecording(true);
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(localize(text));
  const lang = $('#language').value === 'hi' ? 'hi-IN' : 'en-IN';
  utterance.lang = lang;
  const voice = speechSynthesis.getVoices().find(item => item.lang === lang);
  if (voice) utterance.voice = voice;
  utterance.rate = 0.95;
  speechSynthesis.speak(utterance);
}

async function api(path, {method = 'GET', body, auth = true} = {}) {
  const headers = {'Content-Type':'application/json'};
  if (auth && credentials) headers.Authorization = `Bearer ${credentials.token}`;
  const response = await fetch(path, {method,headers,cache:'no-store',body:body === undefined ? undefined : JSON.stringify(body)});
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'The server could not save this turn.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function storeCredentials(value) {
  credentials = value;
  try {localStorage.setItem(storageKey, JSON.stringify(value));} catch {}
}

function setBusy(value, message='Saving your turn…') {
  busy = value;
  $('.workspace').setAttribute('aria-busy',String(value));
  $('#save-status').classList.toggle('is-saving',value);
  $('#submit').innerHTML=value?'Please wait…':'Send <span>↗</span>';
  $('#submit').disabled = value;
  $('#mic').disabled = value;
  $('#restart').disabled = value;
  $('#quick-actions').querySelectorAll('button').forEach(button => button.disabled = value);
  $('#lesson-grid').querySelectorAll('button').forEach(button => button.disabled = value);
  $('#surprise').disabled = value;
  $('#save-status').textContent = value ? message : savedStatus;
}

function codeView() {
  const activeFrames = session.trace?.comparison || session.trace?.frames;
  const frame = activeFrames?.[Math.min(step,activeFrames.length-1)];
  const currentLine = frame?.line;
  const original = session.trace?.source;
  const oldLines = Array.isArray(original) ? original : typeof original === 'string' ? original.split('\n') : [];
  $('#code').innerHTML = session.code.map((source, index) => `<div class="code-line ${index+1 === currentLine ? 'active' : ''} ${session.trace?.comparison && oldLines[index] !== source ? 'changed' : ''}"><span class="line-number">${index+1}</span><span class="code-text">${highlight(source)}</span></div>`).join('');
  $('#change-note').hidden = !session.trace?.comparison;
  if (session.trace?.comparison) $('#change-note').textContent = session.kind === 'reverse-viva' ? 'Two edits to compare: line 1 changes const to let; line 2 replaces push with assignment to a new array. Inspect both highlighted lines.' : `Your spoken change → ${session.intervention || 'Make it a copy'}. Highlighted lines show the edited program.`;
  $('#line-label').textContent = `${session.code.length} lines`;
  const prefix = session.lessonId || 'alias';
  $('#file-name').textContent = `${prefix}${/transfer|complete/.test(session.stage) ? '_fresh' : session.stage === 'compare' ? '_experiment' : ''}.${session.extension || 'py'}`;
  $('#code-language').textContent = session.language || 'Python';
  $('#coach-challenge').hidden = session.kind !== 'reverse-viva' || !['predict','confirm','replay'].includes(session.stage);
  $('#coach-claim').textContent = session.challenge || '';
}

function objectDiagram(frame) {
  if (!frame) return '';
  if (frame.render) return cssPreview(frame.render);
  const references = frame.names || frame.variables || {};
  return Object.entries(frame.objects || {}).map(([id, items]) => {
    const names = Object.entries(references).filter(([, value]) => value === id).map(([name]) => name);
    const innerReferences = frame.edges?.[id] || frame.objectRefs?.[id];
    const cells = items.map((item,index) => {
      const ref = item?.$ref || innerReferences?.[index];
      return `<span class="cell">${ref ? `<span class="inner-ref">↳ ${escapeHTML(typeof ref === 'object' ? ref.$ref : ref)}</span>` : escapeHTML(Array.isArray(item) ? JSON.stringify(item) : item)}</span>`;
    }).join('');
    return `<div class="object-group"><div class="refs">${names.map(name => `<span class="ref">${escapeHTML(name)}</span>`).join('')}</div><div class="list-box"><div class="object-id">${escapeHTML(id.replace('list','list '))}</div><div class="cells">${cells || '<span class="cell">empty</span>'}</div></div></div>`;
  }).join('') + Object.entries({...Object.fromEntries(Object.entries(references).filter(([,value]) => !(value in (frame.objects || {})))),...(frame.scalars || {})}).map(([name,value])=>`<div class="scalar"><span>${escapeHTML(name)}</span><strong>${escapeHTML(value)}</strong></div>`).join('');
}

function renderTrace() {
  const trace = session.trace;
  $('#replay').hidden = !trace;
  $('#before-replay').hidden = Boolean(trace);
  if (!trace) return;
  $('#jump-evidence').hidden = !trace.evidence;
  const frames = trace.frames;
  const frameCount = Math.max(frames.length,trace.comparison?.length || 0);
  step = Math.min(step, frameCount - 1);
  const frame = frames[Math.min(step,frames.length-1)];
  const edited = trace.comparison?.[Math.min(step,trace.comparison.length-1)];
  $('#replay .replay-title strong').textContent = session.languageId === 'css' ? 'Watch the box model' : 'Follow the execution';
  $('#step-label').textContent = edited ? `Original L${frame.line} · Changed L${edited.line} · ${step+1}/${frameCount}` : `After line ${frame.line} · ${step+1}/${frameCount}`;
  $('#trace-slider').max = frameCount - 1;
  $('#trace-slider').value = step;
  $('#prev-step').disabled = step === 0;
  $('#next-step').disabled = step === frameCount - 1;
  if (trace.comparison) {
    const other = trace.comparison[Math.min(step,trace.comparison.length-1)];
    $('#diagram').innerHTML = `<div class="comparison"><h4>Original · after line ${frame.line}${step >= frames.length-1 ? ' · finished' : ''}</h4><div class="diagram">${objectDiagram(frame)}</div><p class="trace-source">${escapeHTML(frame.source)}${frame.output ? ' → '+escapeHTML(frame.output):''}</p></div><div class="comparison"><h4>Your experiment · after line ${other.line}${step >= trace.comparison.length-1 ? ' · finished' : ''}</h4><div class="diagram">${objectDiagram(other)}</div><p class="trace-source">${escapeHTML(other.source)}${other.output ? ' → '+escapeHTML(other.output):''}</p></div>`;
  } else {
    $('#diagram').innerHTML = objectDiagram(frame);
  }
  $('#output').textContent = edited ? `Original → ${frame.output || 'not printed yet'} · Changed → ${edited.output || 'not printed yet'}` : frame.output ? `${session.languageId === 'css' ? 'Calculated width' : 'Printed'} → ${frame.output}${session.languageId === 'css' ? 'px' : ''}` : `Just ran → ${frame.source}`;
  const evidence = trace.evidence;
  $('#evidence-note').hidden = !evidence;
  const engines = {python:'CPython execution snapshots',javascript:'Node.js execution snapshots',cpp:'Compiled C++ execution snapshots',css:'CSS box model · preview measured by your browser'};
  if (evidence) $('#evidence-note').textContent = `Verified exercise · ${engines[session.languageId || 'python']}`;
  if (session.languageId === 'css') requestAnimationFrame(() => {
    $('#diagram').querySelectorAll('.css-live-card').forEach(card => {
      const width = Math.round(card.getBoundingClientRect().width * 100) / 100;
      const expected = Number(card.dataset.expectedWidth);
      const rounding = Math.abs(width - expected) > 0.05 ? ' · borders rounded to device pixels' : '';
      card.closest('.css-render').querySelector('.css-measurement').textContent = `Measured in your browser → ${width}px${rounding}`;
    });
  });
}

function renderSummary() {
  const summary = session.summary;
  $('#summary').hidden = !summary;
  if (!summary) return;
  const after = summary.after || {};
  $('#summary').dataset.outcome=summary.transferCorrect?'explained':'revisit';
  $('#summary').innerHTML = `<div class="discovery-heading"><span class="discovery-mark" aria-hidden="true">${summary.transferCorrect?'✳':'↺'}</span><div><span class="completion-stamp">EXPERIMENT COMPLETE</span><span class="discovery-subtitle">${escapeHTML(session.language || 'Python')} · YOUR THINKING RECORD</span></div></div><h3>You put your idea to the test.</h3><p>${summary.transferCorrect ? 'Your fresh prediction and explanation matched the verified result.' : 'Use the replay to explore the fresh example, then revisit this idea.'}</p><div class="reasoning-pair"><blockquote><span>01 / YOUR FIRST EXPLANATION</span><p>“${escapeHTML(session.initialClaim?.quote || '')}”</p></blockquote><span class="reasoning-bridge" aria-hidden="true">↓</span><blockquote><span>02 / YOUR FRESH EXPLANATION</span><p>“${escapeHTML(session.transferClaim?.quote || '')}”</p></blockquote></div><div class="lab-takeaway"><span>TAKE THIS TO YOUR NEXT LAB</span><p>${escapeHTML(summary.reviewNote || 'Use the replay to test your prediction.')}</p></div><div class="discovery-actions"><button class="primary" id="copy-summary">Copy lesson record ↗</button><button class="outline" id="again">Revisit</button><button class="outline" id="next-lesson">Next mystery ↗</button></div><p id="copy-status" role="status"></p>`;
  $('#copy-summary').onclick = copySummary;
  $('#again').onclick = () => newSession(selectedLesson);
  $('#next-lesson').onclick = () => newSession(nextLesson());
  const before = summary.before || {};
  const result = checks => `${checks.outputCorrect ? '✓' : '↺'} Result · ${checks.reasonCorrect ? '✓' : '↺'} Reason`;
  const proof = document.createElement('div');
  proof.className = 'proof-grid';
  proof.innerHTML = `<div><span>First prediction</span><strong>${result(before)}</strong></div><div><span>Fresh challenge</span><strong>${result(after)}</strong></div><p>Your first attempt and a different, fresh example. Each result and reason is checked separately.</p>`;
  $('#summary h3').after(proof);
  const related = relatedLessons(session.lessonId).map(id => catalog.find(lesson => lesson.id === id)).filter(Boolean);
  if (related.length) {
    const bridge = document.createElement('div');
    bridge.className = 'language-bridge';
    bridge.innerHTML = '<span class="eyebrow">SAME QUESTION. A NEW LANGUAGE.</span><h4>Does your explanation travel?</h4><p>Assignment behaves differently across languages. Make a fresh prediction before seeing the next trace.</p>';
    related.forEach(lesson => {
      const button = document.createElement('button'); button.className = 'outline';
      button.textContent = `Try ${lesson.language} ↗`;
      button.onclick = () => {selectedLanguage = 'all'; syncLanguageFilters(); newSession(lesson.id);};
      bridge.append(button);
    });
    $('#summary').append(bridge);
  }
  rememberCompletion();
}

function renderDiagnosis() {
  const diagnosis = diagnosisFor(session);
  $('#diagnosis').hidden = !diagnosis;
  if (!diagnosis) return;
  $('#diagnosis').innerHTML = `<div class="diagnosis-head"><span>PEHLA FARQ</span><button class="plain" id="diagnosis-jump">Inspect line ${diagnosis.line} ↗</button></div><h3>${escapeHTML(diagnosis.title)}</h3><blockquote>“${escapeHTML(diagnosis.quote)}”</blockquote><div class="evidence-checks"><span>${diagnosis.outputCorrect ? '✓ Result matched' : '↺ Result differs'}</span><span>${diagnosis.reasonCorrect ? '✓ Reason matched' : '↺ Reason differs'}</span></div><p>${escapeHTML(diagnosis.fact)}</p><small>Based on your confirmed explanation and the verified exercise trace.</small>`;
  $('#diagnosis-jump').onclick = () => moveReplay('checkpoint');
}

function moveReplay(command) {
  const trace = session?.trace;
  if (!trace) return false;
  const end = Math.max(trace.frames.length,trace.comparison?.length || 0)-1;
  if (command === 'checkpoint' && !trace.evidence) {
    voiceStatus('This view has no diagnosis checkpoint. Use first step, next step, or last step.');
    return true;
  }
  step = command === 'first' ? 0 : command === 'last' ? end : command === 'checkpoint' ? trace.focusIndex ?? 0 : Math.min(end,Math.max(0,step + (command === 'previous' ? -1 : 1)));
  codeView(); renderTrace();
  voiceStatus(`Showing step ${step+1} of ${end+1}. Your lesson progress is unchanged.`);
  return true;
}

function render() {
  const traceIdentity = JSON.stringify([session.trace?.mode,session.trace?.line]);
  if (lastTrace !== traceIdentity) {
    step = session.trace?.comparison ? Math.max(session.trace.frames.length,session.trace.comparison.length)-1 : session.trace?.focusIndex ?? Math.max(0, (session.trace?.frames || []).findIndex(frame => frame.line === session.trace?.line));
    lastTrace = traceIdentity;
  }
  const phase = /transfer|complete/.test(session.stage) ? 2 : /replay|compare/.test(session.stage) ? 1 : 0;
  $('.progress').querySelectorAll('li').forEach((node,index) => {
    node.classList.toggle('active', index === phase);
    node.classList.toggle('done', index < phase);
    if (index === phase) node.setAttribute('aria-current','step'); else node.removeAttribute('aria-current');
  });
  $('#coach-status').textContent = session.stage === 'complete' ? 'A little closer to understanding' : /confirm/.test(session.stage) ? 'Check what I heard' : session.kind === 'reverse-viva' ? 'You explain. The coach listens.' : 'One question at a time';
  selectedLesson = session.lessonId || 'alias';
  $('#lesson-name').textContent = `${session.title || 'The cart experiment'}${phase === 2 ? ' · fresh challenge' : ''}`;
  const messages = session.history.slice(-6);
  $('#conversation').innerHTML = messages.map(message => `<div class="message ${message.role === 'learner' ? 'learner' : ''}">${message.role === 'learner' ? '<span class="message-label">Your words</span>' : ''}${escapeHTML(message.role === 'coach' ? localize(message.text) : message.text)}</div>`).join('');
  const showClaim = /confirm/.test(session.stage);
  $('#claim').hidden = !showClaim;
  if (showClaim) $('#claim').innerHTML = `<span class="claim-label">YOUR MODEL, BEFORE WE RUN</span><strong>${escapeHTML(session.claim?.count ?? session.claim?.values?.join(', ') ?? session.claim?.value ?? 'Your prediction')}</strong><span>${escapeHTML(session.claim?.quote || '')}</span><small>Confirm it, or tell me what to change.</small>`;
  form.hidden = session.stage === 'complete';
  $('#speech-input-modes').hidden = session.stage === 'complete';
  $('.voice-toolbar').hidden = session.stage === 'complete';
  $('#flow-guide').hidden = session.stage === 'complete' || inputMode !== 'flow';
  $('#quick-actions').innerHTML = '';
  const action = session.intervention;
  const actionText = typeof action === 'string' ? action : action?.command || 'make it a copy';
  const options = /confirm/.test(session.stage) ? [['Haan, correct','haan'],['Let me correct it','no']] : session.stage === 'replay' ? [[typeof action === 'object' ? action.label || actionText : actionText,actionText]] : session.stage === 'compare' ? [['Try a fresh example','next']] : [];
  options.forEach(([label,text]) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = label;
    button.onclick = () => submitTurn(text);
    $('#quick-actions').append(button);
  });
  codeView(); renderTrace(); renderDiagnosis(); renderSummary();
  $('#save-status').textContent = savedStatus;
  $('#evidence-note').hidden = !session.trace?.evidence;
  renderCatalog();
  updateClock();
  renderLabGuidance();
  const renderedVersion=`${session.id}:${session.version}`;
  requestAnimationFrame(()=>{
    if(renderedVersion===`${session.id}:${session.version}`)$('#conversation').scrollTo({top:$('#conversation').scrollHeight,behavior:'instant'});
  });
}

function renderLabGuidance() {
  const steps={
    predict:['01 / PREDICT','Read the code. Make it your prediction.','Explain the result you expect, and why. The trace stays hidden until you confirm.'],
    confirm:['01 / CONFIRM','Check the interpretation.','Confirm what the coach understood, or correct it before seeing the evidence.'],
    replay:['02 / EXPLORE','Find your first difference.','Inspect the checkpoint, then ask for the code change to test your explanation.'],
    compare:['02 / COMPARE','One change. Two executions.','Follow the original and changed programs. When ready, try the fresh case.'],
    transfer:['03 / TRY AGAIN','A fresh case. Your explanation.','Predict before the trace appears. Explain which rule carries into this example.'],
    confirm_transfer:['03 / CONFIRM','Check your fresh explanation.','Confirm the interpretation or correct it. Result and reasoning are checked separately.'],
    complete:['03 / REFLECT','Your thinking, side by side.','Keep the discovery, or revisit the part that needs another look.']
  };
  const [tag,title,copy]=steps[session.stage]||steps.predict;
  const reverseComparison=session.kind==='reverse-viva'&&session.stage==='compare';
  $('#lab-phase').textContent=tag;$('#lab-brief-title').textContent=reverseComparison?'Two edits. Two executions.':title;$('#lab-brief-copy').textContent=reverseComparison?'Inspect both highlighted changes: the binding and the array operation. Then try the fresh case.':copy;
  $('#lab-brief').dataset.phase=/transfer|complete/.test(session.stage)?'fresh':/replay|compare/.test(session.stage)?'explore':'predict';
  const key=`${session.id}:${session.stage}`;
  if(presentedPhase && presentedPhase!==key && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    $('.coach-side').getAnimations?.().forEach(animation=>animation.cancel());
    $('.coach-side').animate?.([{opacity:.65,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:190,easing:'ease-out'});
  }
  presentedPhase=key;
}

async function submitTurn(text, {fromViva=false}={}) {
  if (busy || !session || !text.trim()) return {ok:false};
  if(!fromViva && voiceViva?.isActive())voiceViva.pause('Voice Viva paused for your edited answer. Resume for the next spoken question.');
  stopRecording(true);
  studentHub?.stopVoice();
  const navigation = replayCommand(text);
  if (navigation && moveReplay(navigation)) {answer.value = ''; return {ok:true,prompt:`${$('#voice-status').textContent} ${session.prompt}`,stage:session.stage};}
  setBusy(true);
  const trimmed = text.trim();
  // Keep this key on retry, so an uncertain network response cannot add two turns.
  if (!pendingTurn || pendingTurn.text !== trimmed || pendingTurn.version !== session.version) {
    pendingTurn = {text:trimmed,version:session.version,requestId:crypto.randomUUID()};
  }
  try {
    const previousStage = session.stage;
    session = await api(`/api/sessions/${credentials.id}/turn`, {method:'POST',body:pendingTurn});
    if (vivaMode && session.stage === 'transfer' && previousStage !== 'transfer') vivaDeadline = Date.now()+60000;
    pendingTurn = null;
    savedStatus = 'Progress saved';
    answer.value = '';
    render();
    resetVoiceHint();
    if(session.summary && pilotSessionId===session.id)pilot.finish(session.summary);
    if(!fromViva)speak(session.prompt);
    return {ok:true,prompt:session.prompt,complete:session.stage==='complete',stage:session.stage};
  } catch (error) {
    if (error.status === 409) {
      try {session = await api(`/api/sessions/${credentials.id}`); render(); pendingTurn = null;} catch {}
      voiceStatus('Your session changed in another window. Review the current question and send again.',true);
    } else {
      voiceStatus(`Couldn’t save your answer. Your text is still here. ${error.status ? error.message : 'Check the connection and try again.'}`,true);
    }
    savedStatus = 'Connection interrupted · your answer is kept';
    return {ok:false};
  } finally {setBusy(false);}
}

async function newSession(lessonId = selectedLesson, focus = true) {
  if (busy) return false;
  voiceViva?.stop();
  pilotSessionId=null;
  stopRecording(true);
  studentHub?.stopVoice();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  setBusy(true,'Opening your experiment…');
  try {
    session = await api('/api/sessions', {method:'POST',body:{lessonId},auth:false});
    storeCredentials({id:session.id,token:session.token});
    pendingTurn = null; lastTrace = null; answer.value = ''; selectedLesson = lessonId; savedStatus = 'Progress saved';
    vivaDeadline = vivaMode ? Date.now()+60000 : undefined;
    render();
    if (focus) $('.workspace-heading').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',block:'start'});
    resetVoiceHint();
    return true;
  } catch {
    savedStatus = 'Connection interrupted';
    voiceStatus('The lesson server is unavailable. Press Restart lesson to retry.',true);
    return false;
  } finally {setBusy(false);}
}

function stopRecording(cancel) {
  clearTimeout(pauseTimer);
  if (!recognition) return;
  if (cancel) {recordingGeneration++; recognition.abort();} else recognition.stop();
  recording = false;
  $('#mic').classList.remove('recording');
  $('#mic-label').textContent = inputMode === 'flow' ? 'Focus for Flow dictation' : 'Speak your answer';
}

function startRecording() {
  if(voiceViva?.isActive())voiceViva.pause('Voice Viva paused for manual dictation.');
  studentHub?.stopVoice();
  if (inputMode === 'flow') {
    answer.focus();
    voiceStatus('Answer box focused. Use your configured Wispr Flow shortcut, speak, then review and send.');
    return;
  }
  if (recording) {stopRecording(false); return;}
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    answer.focus();
    voiceStatus('This browser has no speech recognition. Dictate here with Wispr Flow, or type your answer.',true);
    return;
  }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const instance = new SpeechRecognition();
  recognition = instance;
  const generation = ++recordingGeneration;
  const base = answer.value.trim();
  let captured = false;
  let recognitionFailed = false;
  instance.lang = $('#language').value === 'hi' ? 'hi-IN' : 'en-IN';
  instance.continuous = true;
  instance.interimResults = true;
  recording = true;
  $('#mic-label').textContent = 'Starting microphone…';
  instance.onstart = () => {
    if (generation !== recordingGeneration) return;
    recording = true; $('#mic').classList.add('recording');
    $('#mic-label').textContent = 'Stop recording';
    voiceStatus('Listening… finish your thought, then press Stop recording.');
  };
  instance.onresult = event => {
    if (generation !== recordingGeneration) return;
    let final = ''; let interim = '';
    for (let index = 0; index < event.results.length; index++) {
      if (event.results[index].isFinal) final += event.results[index][0].transcript + ' ';
      else interim += event.results[index][0].transcript;
    }
    answer.value = [base, final.trim()].filter(Boolean).join(' ');
    captured = Boolean(final.trim());
    voiceStatus(interim ? `Hearing… ${interim}` : 'Captured. Review your words before sending.');
    clearTimeout(pauseTimer);
    if ($('#voice-autosend').checked && final.trim() && !interim) {
      pauseTimer = setTimeout(() => {
        if (generation === recordingGeneration && !busy && answer.value.trim()) submitTurn(answer.value);
      },2200);
    }
  };
  instance.onerror = event => {
    if (generation !== recordingGeneration) return;
    clearTimeout(pauseTimer);
    recognitionFailed = true;
    const messages = {'not-allowed':'Microphone access was denied. Enable it in your browser, use Wispr Flow, or type your answer.',network:'Speech recognition lost its connection. Your text is kept. Retry or dictate with Wispr Flow.','audio-capture':'No microphone was found. Connect one, or type your answer.','no-speech':'I couldn’t hear an answer. Try again when you’re ready.','language-not-supported':'This language is unavailable in browser speech. Use Wispr Flow or type your answer.'};
    voiceStatus(messages[event.error] || 'Recognition stopped. You can retry or edit your answer.',true);
  };
  instance.onend = () => {
    if (generation !== recordingGeneration) return;
    recording = false; $('#mic').classList.remove('recording'); $('#mic-label').textContent = 'Speak your answer';
    if (captured && !recognitionFailed) voiceStatus('Captured. Review your words before sending.');
  };
  try {instance.start();} catch {recording=false; $('#mic-label').textContent='Speak your answer'; voiceStatus('Could not start the microphone. Retry or dictate with Wispr Flow.',true);}
}

async function copySummary() {
  const record = {lesson:`Pehla Farq · ${session.title || 'Cart backup'}`,initialClaim:session.initialClaim,transferClaim:session.transferClaim,summary:session.summary,history:session.history};
  try {await navigator.clipboard.writeText(JSON.stringify(record,null,2)); $('#copy-status').textContent = 'Lesson record copied.';}
  catch {
    const blob = new Blob([JSON.stringify(record,null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href=url; link.download='pehla-farq-lesson.json'; link.click(); URL.revokeObjectURL(url);
    $('#copy-status').textContent = 'Lesson record downloaded.';
  }
}

form.onsubmit = event => {event.preventDefault(); submitTurn(answer.value);};
$('#mic').onclick = startRecording;
$('#restart').onclick = () => newSession(selectedLesson);
$('#language').onchange = () => {voiceViva?.pause('Language changed. Resume to hear the current question.');stopRecording(true); if (session) render();};
$('#sound').onclick = () => {
  readAloud = !readAloud;
  $('#sound').setAttribute('aria-pressed',String(readAloud));
  $('#sound').textContent = readAloud ? '◖ Spoken prompts on' : '◖ Read prompts aloud';
  if (readAloud && session) speak(session.prompt); else if ('speechSynthesis' in window) speechSynthesis.cancel();
};
$('#voice-help').onclick = () => $('#help-dialog').showModal();
$('#close-help').onclick = () => $('#help-dialog').close();
$('#repeat-prompt').onclick = () => {
  if (!session || !('speechSynthesis' in window)) return voiceStatus('Spoken prompts are unavailable in this browser.',true);
  const previous = readAloud;
  readAloud = true; speak(session.prompt); readAloud = previous;
};
$('#voice-autosend').onchange = () => {
  clearTimeout(pauseTimer);
  voiceStatus($('#voice-autosend').checked ? 'After a clear final transcript and a 2-second pause, your words will be sent. Confirm the interpretation before any feedback.' : 'Review your transcript and press Send when ready.');
};
$('#trace-slider').oninput = event => {step = Number(event.target.value); codeView(); renderTrace();};
$('#prev-step').onclick = () => moveReplay('previous');
$('#next-step').onclick = () => moveReplay('next');
$('#first-step').onclick = () => moveReplay('first');
$('#last-step').onclick = () => moveReplay('last');
$('#jump-evidence').onclick = () => moveReplay('checkpoint');
$('#demo-guide').onclick = () => $('#demo-dialog').showModal();
$('#close-demo').onclick = () => $('#demo-dialog').close();
$('#start-demo').onclick = () => {$('#demo-dialog').close();selectedLanguage = 'all';syncLanguageFilters();newSession('alias');};
answer.addEventListener('keydown',event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {event.preventDefault();submitTurn(answer.value);}
});
window.addEventListener('pagehide',() => {voiceViva?.stop();stopRecording(true); if ('speechSynthesis' in window) speechSynthesis.cancel();});

async function initialize() {
  setBusy(true,'Connecting to your lab…');
  await refreshCatalog();
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      credentials = JSON.parse(stored);
      session = await api(`/api/sessions/${credentials.id}`);
      render(); setBusy(false); return;
    }
  } catch (error) {
    if (error.status === 401) credentials = null;
    else if (credentials) {
      savedStatus = 'Unable to reconnect to your saved lesson';
      voiceStatus('Your saved session is kept. Reload to reconnect, or choose a lesson to start again.',true);
      setBusy(false); return;
    }
  }
  setBusy(false);
  await newSession(selectedLesson,false);
}

async function refreshCatalog() {
  if (catalogRequest) return catalogRequest;
  $('#refresh-catalog').disabled = true;
  $('#catalog-status').textContent = 'Checking for experiments…';
  catalogRequest = (async()=>{
    try {
      const result = await api('/api/lessons',{auth:false});
      if (!Array.isArray(result.lessons) || !result.lessons.length) throw new Error('Empty catalog');
      catalog = result.lessons; catalogUpdated = Date.now(); renderCatalog();
      $('#catalog-status').textContent = 'Experiments are up to date.';
    } catch {
      $('#catalog-status').textContent = catalog.length ? 'Could not refresh. Your loaded experiments and current answer are kept. Try again.' : 'Experiments could not load. Check your connection and press Refresh experiments.';
      if (!catalog.length) $('#lesson-grid').textContent = 'Waiting for the experiment list…';
    } finally {$('#refresh-catalog').disabled=false;catalogRequest=null;}
  })();
  return catalogRequest;
}

$('#refresh-catalog').onclick = refreshCatalog;
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden' && voiceViva?.isActive())voiceViva.pause('Voice Viva paused while this tab is in the background.');
  if (document.visibilityState === 'visible' && Date.now()-catalogUpdated > 30000) refreshCatalog();
});

function renderCatalog() {
  if (!catalog.length) return;
  const marks = ['↗','↺','⌁','⊞'];
  const visible = catalog.filter(lesson => selectedLanguage === 'all' || (lesson.languageId || 'python') === selectedLanguage);
  const languageName = selectedLanguage === 'all' ? '' : `${visible[0]?.language || selectedLanguage} `;
  $('#catalog-count').textContent = `${visible.length} ${languageName}experiment${visible.length === 1 ? '' : 's'}`;
  $('#lesson-grid').innerHTML = visible.map((lesson,index) => {
    const completed = journal.filter(item => item.lessonId === lesson.id);
    const latest = completed.at(-1);
    const reverse = lesson.kind === 'reverse-viva';
    return `<button class="lesson-card ${reverse ? 'reverse-card' : ''} ${selectedLesson === lesson.id ? 'selected' : ''}" data-lesson="${escapeHTML(lesson.id)}" aria-pressed="${selectedLesson === lesson.id}"><span class="lesson-symbol">${reverse ? '⇄' : marks[index%marks.length]}</span><span class="lesson-card-content"><span class="lesson-language">${reverse ? 'YOU TEACH · ' : ''}${escapeHTML(lesson.language || 'Python')}</span><strong>${escapeHTML(lesson.title)}</strong><span>${escapeHTML(lesson.description)}</span><small>${latest ? latest.summary.transferCorrect ? 'Fresh challenge explained ✓' : 'Ready to revisit ↺' : reverse ? 'Challenge the coach' : 'Start an experiment'} <span>↗</span></small></span></button>`;
  }).join('');
  $('#lesson-grid').querySelectorAll('button').forEach(button => {button.disabled=busy;button.onclick=()=>newSession(button.dataset.lesson);});
  $('#journal-count').textContent = journal.length;
  const review = journal.filter(item => !item.summary.transferCorrect);
  $('#revision-note').textContent = review.length ? `${review.length} experiment${review.length === 1 ? '' : 's'} to revisit. Try explaining them again in your own words.` : journal.length ? `${journal.length} completed experiment${journal.length === 1 ? '' : 's'}. Your explanations are ready for revision.` : 'Your completed experiments will become a personal revision list.';
  studentHub?.refresh();
}

function rememberCompletion() {
  if (journal.some(item => item.id === session.id)) return;
  journal.push({id:session.id,lessonId:session.lessonId || 'alias',title:session.title || 'Cart backup',at:new Date().toISOString(),initialClaim:session.initialClaim,transferClaim:session.transferClaim,summary:session.summary});
  journal=journal.slice(-100);
  try {localStorage.setItem(journalKey,JSON.stringify(journal));} catch {savedStatus='Lesson saved on server · local journal could not save';$('#save-status').textContent=savedStatus;}
}

function nextLesson() {
  const ids=catalog.filter(item=>selectedLanguage === 'all' || (item.languageId || 'python') === selectedLanguage).map(item=>item.id);
  return ids.find(id=>!journal.some(item=>item.lessonId===id)) || ids[(ids.indexOf(selectedLesson)+1)%ids.length] || 'alias';
}

function openJournal() {
  const explained=journal.filter(item=>item.summary.transferCorrect).length;
  $('#journal-stats').innerHTML=`<div><strong>${journal.length}</strong><span>Experiments completed</span></div><div><strong>${explained}</strong><span>Fresh cases explained</span></div><div><strong>${journal.length-explained}</strong><span>Ready to revisit</span></div>`;
  $('#journal-list').innerHTML=journal.length ? [...journal].reverse().map(item=>`<article class="journal-entry"><div><h3>${escapeHTML(item.title)}</h3><span class="result-pill ${item.summary.transferCorrect?'understood':''}">${item.summary.transferCorrect?'Fresh case explained':'Revisit this idea'}</span></div><blockquote><small class="quote-label">Before the experiment</small>“${escapeHTML(item.initialClaim?.quote || '')}”</blockquote><p>${escapeHTML(item.summary.reviewNote || 'Try the fresh example again and explain each change.')}</p><button class="plain" data-review="${escapeHTML(item.lessonId)}">Run a fresh session ↗</button></article>`).join('') : '<div class="journal-empty"><span>✳</span><h3>Your first discovery goes here.</h3><p>Finish an experiment to save your explanation, the fresh challenge, and a revision note.</p></div>';
  $('#journal-list').querySelectorAll('[data-review]').forEach(button=>button.onclick=()=>{$('#journal-dialog').close();newSession(button.dataset.review);});
  $('#export-journal').disabled=!journal.length;
  $('#journal-dialog').showModal();
}

function setMode(enabled) {
  vivaMode=enabled;
  $('#guided-mode').setAttribute('aria-pressed',String(!enabled));
  $('#viva-mode').setAttribute('aria-pressed',String(enabled));
  $('#mode-note').textContent=enabled?'Explain it as you would in a lab viva. The timer is for practice; it never grades you.':'Take your time. Explore every line.';
  vivaDeadline=enabled ? Date.now()+60000 : undefined;
  clearInterval(vivaInterval);
  if (enabled) vivaInterval=setInterval(updateClock,1000);
  updateClock();
}

function updateClock() {
  const active=vivaMode && session && ['predict','transfer'].includes(session.stage);
  $('#viva-clock').hidden=!active;
  if (!active) return;
  const seconds=Math.max(0,Math.ceil((vivaDeadline-Date.now())/1000));
  $('#viva-clock').textContent=seconds ? `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}` : 'Keep thinking — take your time';
}

$('#journal-button').onclick=openJournal;
$('#open-revision').onclick=openJournal;
$('#close-journal').onclick=()=>$('#journal-dialog').close();
$('#guided-mode').onclick=()=>setMode(false);
$('#viva-mode').onclick=()=>setMode(true);
$('#surprise').onclick=()=>newSession(nextLesson());
$('#export-journal').onclick=async()=>{
  try {await navigator.clipboard.writeText(JSON.stringify(journal,null,2));$('#journal-export-status').textContent='Journal copied.';}
  catch {const blob=new Blob([JSON.stringify(journal,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='pehla-farq-journal.json';link.click();URL.revokeObjectURL(url);$('#journal-export-status').textContent='Journal downloaded.';}
};

function cssPreview(render) {
  const {width,padding,border,boxSizing,contentWidth} = render;
  if (![width,padding,border,contentWidth].every(Number.isFinite) || !['border-box','content-box'].includes(boxSizing)) return '';
  return `<div class="css-render"><p class="css-render-title">${escapeHTML(boxSizing)} · declared width ${width}px</p><div class="css-live-card" data-expected-width="${boxSizing === 'content-box' ? width + 2 * padding + 2 * border : width}" style="width:${width}px;padding:${padding}px;border:${border}px solid #9d80bd;box-sizing:${boxSizing}"><span>content · ${contentWidth}px</span></div><p class="css-measurement">Measuring in your browser…</p><small>Padding ${padding}px per side · border ${border}px per side</small></div>`;
}

function resetVoiceHint() {
  voiceStatus(inputMode === 'flow' ? 'Use Wispr Flow in this answer box. Review the transcript before sending.' : 'Speak using this browser, or select Wispr Flow dictation.');
}

function syncLanguageFilters() {
  $('#language-filters').querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed',String(item.dataset.language === selectedLanguage)));
  renderCatalog();
}

$('#language-filters').querySelectorAll('button').forEach(button => button.onclick = () => {
  selectedLanguage = button.dataset.language;
  $('#language-filters').querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
  renderCatalog();
});
$('#speech-input-modes').querySelectorAll('button').forEach(button => button.onclick = () => {
  stopRecording(true);
  inputMode = button.dataset.input;
  voiceViva?.pause('Input mode changed. Continue here, or resume Voice Viva with the browser microphone.');
  $('#speech-input-modes').querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
  $('#flow-guide').hidden = inputMode !== 'flow';
  $('#voice-autosend').disabled = inputMode === 'flow';
  if (inputMode === 'flow') $('#voice-autosend').checked = false;
  $('#mic-label').textContent = inputMode === 'flow' ? 'Focus for Flow dictation' : 'Speak your answer';
  answer.focus(); resetVoiceHint();
});
voiceViva=createVoiceViva({
  recognize:()=>{const Engine=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Engine)throw new Error('Unavailable');return new Engine();},
  speak:(text,done,fail)=>{
    if(!('speechSynthesis' in window))return fail();
    const utterance=new SpeechSynthesisUtterance(localize(text));utterance.lang=$('#language').value==='hi'?'hi-IN':'en-IN';utterance.rate=.95;
    utterance.onend=done;utterance.onerror=fail;speechSynthesis.speak(utterance);
  },
  cancelSpeech:()=>{if('speechSynthesis' in window)speechSynthesis.cancel();},
  submit:text=>submitTurn(text,{fromViva:true}),transcript:text=>{answer.value=text;},
  language:()=>$('#language').value==='hi'?'hi-IN':'en-IN',
  event:item=>{if(pilotSessionId===session?.id)pilot.record(item);$('#pilot-export').disabled=!pilot.get();},
  status:(state,message)=>{
    $('#voice-viva').dataset.state=state;$('#viva-state').textContent=state;
    $('#viva-status').textContent=message;$('#viva-pause').disabled=['off','paused','complete'].includes(state);
    $('#viva-resume').hidden=state!=='paused';$('#viva-speak-now').hidden=state!=='speaking';
    $('#viva-stop').disabled=['off','complete'].includes(state);
  }
});
$('#voice-viva-open').onclick=()=>{
  $('#viva-start-error').textContent='';$('#viva-start-title').textContent=`Start a spoken ${session?.title||'coding'} experiment.`;$('#viva-dialog').showModal();
};
$('#viva-close').onclick=()=>$('#viva-dialog').close();
$('#viva-start').onclick=async()=>{
  if(busy)return;
  if(!(window.SpeechRecognition||window.webkitSpeechRecognition)||!('speechSynthesis' in window)){
    $('#viva-start-error').textContent='This browser needs speech recognition and spoken prompts for Voice Viva. Try desktop Chrome, or close this dialog and use Wispr Flow / text in the lab.';return;
  }
  $('#viva-start').disabled=true;
  const ok=await newSession(selectedLesson);
  $('#viva-start').disabled=false;
  if(!ok){$('#viva-start-error').textContent='Could not create a lesson. Check your connection and retry.';return;}
  if($('#pilot-consent').checked){
    pilotSessionId=session.id;
    const saved=pilot.start($('#pilot-kind').value,{lessonId:selectedLesson,language:$('#language').value,noise:$('#pilot-noise').value});
    $('#pilot-status').textContent=saved?'Local test record started. Export it after your attempt.':'Test record is in memory only; browser storage is unavailable. Export before closing.';
  }else{pilot.clear();$('#pilot-status').textContent='Test recording is off. Submitted lesson text is still saved on the lesson server.';}
  $('#viva-dialog').close();stopRecording(true);studentHub?.stopVoice();
  inputMode='browser';$('#speech-input-modes [data-input="browser"]').setAttribute('aria-pressed','true');$('#speech-input-modes [data-input="flow"]').setAttribute('aria-pressed','false');$('#flow-guide').hidden=true;$('#voice-autosend').checked=false;$('#voice-autosend').disabled=false;$('#mic-label').textContent='Speak your answer';
  voiceViva.start(session.prompt);
};
$('#viva-pause').onclick=()=>voiceViva.pause();
$('#viva-stop').onclick=()=>voiceViva.stop();
$('#viva-resume').onclick=()=>{
  if(busy)return $('#viva-status').textContent='Wait for the current turn to finish saving.';
  if(!session||session.stage==='complete')return voiceViva.stop();
  if(inputMode==='flow')return $('#viva-status').textContent='Wispr Flow dictation is selected. Choose Browser microphone in the lab before resuming Voice Viva.';
  if(answer.value.trim())return $('#viva-status').textContent='Your transcript is kept. Review it and press Send, or clear the answer box before resuming listening.';
  stopRecording(true);studentHub?.stopVoice();voiceViva.resume(session.prompt);
};
$('#viva-speak-now').onclick=()=>voiceViva.speakNow();
answer.addEventListener('input',()=>{if(voiceViva.isActive()){pilot.record({type:'transcript-edited',at:Date.now()});voiceViva.pause('Paused while you edit. Press Send to save your correction, then Resume.');}});
$('#pilot-export').disabled=!pilot.get();
$('#pilot-export').onclick=()=>{
  const record=pilot.get();if(!record)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`pehla-farq-${record.kind}-${record.id}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('#pilot-status').textContent='Test record exported. It includes operational events and result checks, without audio or transcript text.';
};
$('#pilot-clear').onclick=()=>{pilotSessionId=null;pilot.clear();$('#pilot-export').disabled=true;$('#pilot-status').textContent='Local test record removed. This does not delete submitted lesson text from the server.';};
const pauseOtherVoice=()=>{if(voiceViva.isActive())voiceViva.pause('Paused for another voice field.');stopRecording(true);if('speechSynthesis' in window)speechSynthesis.cancel();};
doubtClinic=initDoubtClinic({getCatalog:()=>catalog,stopDictation:()=>{pauseOtherVoice();studentHub?.stopVoice();}});
studentHub=initStudentHub({getCatalog:()=>catalog,getJournal:()=>journal,startLesson:id=>{selectedLanguage='all';syncLanguageFilters();newSession(id);},prepareQuestion:note=>doubtClinic.fromNote(note),getQuestionDraft:()=>doubtClinic.draft(),beforeDictation:pauseOtherVoice});
initInterface({getCatalog:()=>catalog,startLesson:id=>{selectedLanguage='all';syncLanguageFilters();newSession(id);},beforeOpen:pauseOtherVoice,isBusy:()=>busy});
initialize();
