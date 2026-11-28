const $ = selector => document.querySelector(selector);
const form = $('#answer-form');
const answer = $('#answer');
let session;
let credentials;
let busy = false;
let recognition;
let recording = false;
let recordingGeneration = 0;
let step = 0;
let lastTrace;
let readAloud = false;
let pendingTurn;
const storageKey = 'pehla-farq-session-v1';

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}

function highlight(source) {
  return escapeHTML(source).replace(/\b(def|return|print|len)\b/g, '<span class="keyword">$1</span>')
    .replace(/\b(\d+)\b/g, '<span class="num">$1</span>')
    .replace(/\b(append|copy)\b/g, '<span class="fn">$1</span>');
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
    .replace('Let’s check your prediction.', 'Chalo apna prediction check karte hain.');
}

function voiceStatus(text, error = false) {
  $('#voice-status').textContent = text;
  $('#voice-status').classList.toggle('error', error);
}

function speak(text) {
  if (!readAloud || !('speechSynthesis' in window)) return;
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
  const response = await fetch(path, {method,headers,body:body === undefined ? undefined : JSON.stringify(body)});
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

function setBusy(value) {
  busy = value;
  $('#submit').disabled = value;
  $('#mic').disabled = value;
  $('#restart').disabled = value;
  $('#quick-actions').querySelectorAll('button').forEach(button => button.disabled = value);
  $('#save-status').textContent = value ? 'Saving your turn…' : 'Progress saved';
}

function codeView() {
  const frame = session.trace?.frames?.[step];
  const currentLine = frame?.line;
  $('#code').innerHTML = session.code.map((source, index) => `<div class="code-line ${index+1 === currentLine ? 'active' : ''}"><span class="line-number">${index+1}</span><span class="code-text">${highlight(source)}</span></div>`).join('');
  $('#line-label').textContent = `${session.code.length} lines`;
  $('#file-name').textContent = /transfer|complete/.test(session.stage) ? 'fresh_example.py' : session.stage === 'compare' ? 'cart_backup_copy.py' : 'cart_backup.py';
}

function objectDiagram(frame) {
  if (!frame) return '';
  const references = frame.names || frame.variables || {};
  return Object.entries(frame.objects || {}).map(([id, items]) => {
    const names = Object.entries(references).filter(([, value]) => value === id).map(([name]) => name);
    if (!names.length) return '';
    return `<div class="object-group"><div class="refs">${names.map(name => `<span class="ref">${escapeHTML(name)}</span>`).join('')}</div><div class="list-box"><div class="object-id">${escapeHTML(id.replace('list','list '))}</div><div class="cells">${items.map(item => `<span class="cell">${escapeHTML(item)}</span>`).join('') || '<span class="cell">empty</span>'}</div></div></div>`;
  }).join('');
}

function renderTrace() {
  const trace = session.trace;
  $('#replay').hidden = !trace;
  $('#before-replay').hidden = Boolean(trace);
  if (!trace) return;
  const frames = trace.frames;
  step = Math.min(step, frames.length - 1);
  const frame = frames[step];
  $('#step-label').textContent = `After line ${frame.line} · ${step+1}/${frames.length}`;
  $('#trace-slider').max = frames.length - 1;
  $('#trace-slider').value = step;
  $('#prev-step').disabled = step === 0;
  $('#next-step').disabled = step === frames.length - 1;
  if (trace.mode === 'comparison') {
    const other = trace.comparison[step];
    $('#diagram').innerHTML = `<div class="comparison"><h4>Original · backup = cart</h4><div class="diagram">${objectDiagram(frame)}</div></div><div class="comparison"><h4>Your experiment · backup = cart.copy()</h4><div class="diagram">${objectDiagram(other)}</div></div>`;
  } else {
    $('#diagram').innerHTML = objectDiagram(frame);
  }
  $('#output').textContent = frame.output ? `Printed → ${frame.output}` : `Just ran → ${frame.source}`;
}

function renderSummary() {
  const summary = session.summary;
  $('#summary').hidden = !summary;
  if (!summary) return;
  $('#summary').innerHTML = `<h3>You put your idea to the test.</h3><p>${summary.transferCorrect ? 'Your fresh prediction and explanation matched Python.' : 'Use the replay to explore the fresh example, then try another session.'}</p><dl><dt>Your first explanation</dt><dd>${escapeHTML(session.initialClaim?.quote || '')}</dd><dt>The fresh example</dt><dd>${summary.after.outputCorrect ? 'Correct values' : 'Review the values'} · ${summary.after.reasonCorrect ? 'Both changes explained' : 'Explore mutation and reassignment'}</dd></dl><button class="primary" id="copy-summary">Copy lesson record ↗</button><button class="outline" id="again">Try again</button><p id="copy-status" role="status"></p>`;
  $('#copy-summary').onclick = copySummary;
  $('#again').onclick = newSession;
}

function render() {
  const traceIdentity = JSON.stringify([session.trace?.mode,session.trace?.line]);
  if (lastTrace !== traceIdentity) {
    step = Math.max(0, (session.trace?.frames || []).findIndex(frame => frame.line === session.trace?.line));
    lastTrace = traceIdentity;
  }
  const phase = /transfer|complete/.test(session.stage) ? 2 : /replay|compare/.test(session.stage) ? 1 : 0;
  $('.progress').querySelectorAll('li').forEach((node,index) => {
    node.classList.toggle('active', index === phase);
    node.classList.toggle('done', index < phase);
    if (index === phase) node.setAttribute('aria-current','step'); else node.removeAttribute('aria-current');
  });
  $('#coach-status').textContent = session.stage === 'complete' ? 'A little closer to understanding' : /confirm/.test(session.stage) ? 'Check what I heard' : 'One question at a time';
  $('#lesson-name').textContent = phase === 2 ? 'A fresh experiment' : 'The cart experiment';
  const messages = session.history.slice(-6);
  $('#conversation').innerHTML = messages.map(message => `<div class="message ${message.role === 'learner' ? 'learner' : ''}">${message.role === 'learner' ? '<span class="message-label">Your words</span>' : ''}${escapeHTML(message.role === 'coach' ? localize(message.text) : message.text)}</div>`).join('');
  $('#conversation').scrollTop = $('#conversation').scrollHeight;
  const showClaim = /confirm/.test(session.stage);
  $('#claim').hidden = !showClaim;
  if (showClaim) $('#claim').textContent = 'You can confirm, speak a correction, or edit your answer below.';
  form.hidden = session.stage === 'complete';
  $('#quick-actions').innerHTML = '';
  const options = /confirm/.test(session.stage) ? [['Haan, correct','haan'],['Let me correct it','no']] : session.stage === 'replay' ? [['Try an actual copy','make it a copy']] : session.stage === 'compare' ? [['Try a fresh example','next']] : [];
  options.forEach(([label,text]) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = label;
    button.onclick = () => submitTurn(text);
    $('#quick-actions').append(button);
  });
  codeView(); renderTrace(); renderSummary();
  $('#save-status').textContent = 'Progress saved';
}

async function submitTurn(text) {
  if (busy || !session || !text.trim()) return;
  stopRecording(false);
  setBusy(true);
  const trimmed = text.trim();
  // Keep this key on retry, so an uncertain network response cannot add two turns.
  if (!pendingTurn || pendingTurn.text !== trimmed || pendingTurn.version !== session.version) {
    pendingTurn = {text:trimmed,version:session.version,requestId:crypto.randomUUID()};
  }
  try {
    session = await api(`/api/sessions/${credentials.id}/turn`, {method:'POST',body:pendingTurn});
    pendingTurn = null;
    answer.value = '';
    render();
    voiceStatus('Or dictate into this box with Wispr Flow.');
    speak(session.prompt);
  } catch (error) {
    if (error.status === 409) {
      try {session = await api(`/api/sessions/${credentials.id}`); render(); pendingTurn = null;} catch {}
      voiceStatus('Your session changed in another window. Review the current question and send again.',true);
    } else {
      voiceStatus(`Couldn’t save your answer. Your text is still here. ${error.status ? error.message : 'Check the connection and try again.'}`,true);
    }
    $('#save-status').textContent = 'Connection interrupted';
  } finally {setBusy(false);}
}

async function newSession() {
  if (busy) return;
  stopRecording(true);
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  setBusy(true);
  try {
    session = await api('/api/sessions', {method:'POST',body:{},auth:false});
    storeCredentials({id:session.id,token:session.token});
    pendingTurn = null; lastTrace = null; answer.value = ''; render();
    voiceStatus('Or dictate into this box with Wispr Flow.');
  } catch {
    voiceStatus('The lesson server is unavailable. Press New session to retry.',true);
  } finally {setBusy(false);}
}

function stopRecording(cancel) {
  if (!recognition) return;
  if (cancel) {recordingGeneration++; recognition.abort();} else recognition.stop();
  recording = false;
  $('#mic').classList.remove('recording');
  $('#mic-label').textContent = 'Speak your answer';
}

function startRecording() {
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
  instance.lang = $('#language').value === 'hi' ? 'hi-IN' : 'en-IN';
  instance.continuous = true;
  instance.interimResults = true;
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
  };
  instance.onerror = event => {
    if (generation !== recordingGeneration) return;
    const messages = {'not-allowed':'Microphone access was denied. Enable it in your browser, use Wispr Flow, or type your answer.',network:'Speech recognition lost its connection. Your text is kept. Retry or dictate with Wispr Flow.','audio-capture':'No microphone was found. Connect one, or type your answer.','no-speech':'I couldn’t hear an answer. Try again when you’re ready.','language-not-supported':'This language is unavailable in browser speech. Use Wispr Flow or type your answer.'};
    voiceStatus(messages[event.error] || 'Recognition stopped. You can retry or edit your answer.',true);
  };
  instance.onend = () => {
    if (generation !== recordingGeneration) return;
    recording = false; $('#mic').classList.remove('recording'); $('#mic-label').textContent = 'Speak your answer';
    if (captured) voiceStatus('Captured. Review your words before sending.');
  };
  try {instance.start();} catch {voiceStatus('Could not start the microphone. Retry or dictate with Wispr Flow.',true);}
}

async function copySummary() {
  const record = {lesson:'Pehla Farq · Cart backup',initialClaim:session.initialClaim,transferClaim:session.transferClaim,summary:session.summary,history:session.history};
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
$('#restart').onclick = newSession;
$('#language').onchange = () => {stopRecording(true); if (session) render();};
$('#sound').onclick = () => {
  readAloud = !readAloud;
  $('#sound').setAttribute('aria-pressed',String(readAloud));
  $('#sound').textContent = readAloud ? '◖ Spoken prompts on' : '◖ Read prompts aloud';
  if (readAloud && session) speak(session.prompt); else if ('speechSynthesis' in window) speechSynthesis.cancel();
};
$('#voice-help').onclick = () => $('#help-dialog').showModal();
$('#close-help').onclick = () => $('#help-dialog').close();
$('#trace-slider').oninput = event => {step = Number(event.target.value); codeView(); renderTrace();};
$('#prev-step').onclick = () => {step--; codeView(); renderTrace();};
$('#next-step').onclick = () => {step++; codeView(); renderTrace();};
window.addEventListener('pagehide',() => {stopRecording(true); if ('speechSynthesis' in window) speechSynthesis.cancel();});

async function initialize() {
  setBusy(true);
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      credentials = JSON.parse(stored);
      session = await api(`/api/sessions/${credentials.id}`);
      render(); setBusy(false); return;
    }
  } catch {credentials = null;}
  setBusy(false);
  await newSession();
}
initialize();
