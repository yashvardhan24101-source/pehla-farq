const storageKey='pehla-farq-study-hub-v1';
const day=86400000;
const clean=(value,max=200)=>typeof value === 'string' ? value.slice(0,max).trim() : '';
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function dateKey(date=new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const parsed=new Date(`${value}T12:00:00`);
  return Number.isFinite(parsed.getTime()) && dateKey(parsed) === value;
}
export function taskTiming(task,now=new Date()) {
  if (task.done) return 'Done';
  if (!validDate(task.due)) return 'No date yet';
  const today=dateKey(now);
  return task.due < today ? 'Overdue' : task.due === today ? 'Due today' : `Due ${new Date(task.due+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'short'})}`;
}
export function revisionQueue(catalog,journal,now=Date.now()) {
  const latest=new Map();
  for (const entry of journal) {
    const time=Date.parse(entry.at);
    if (Number.isFinite(time) && time <= now && time > (latest.get(entry.lessonId)?.time ?? -Infinity)) latest.set(entry.lessonId,{entry,time});
  }
  return catalog.map(lesson=>{
    const saved=latest.get(lesson.id);
    if (!saved) return {...lesson,status:'Not tried yet',due:false,priority:2,dueAt:Infinity};
    const matched=saved.entry.summary?.transferCorrect === true;
    const dueAt=matched ? saved.time+3*day : saved.time;
    return {...lesson,status:!matched ? 'Fresh case needs another try' : dueAt <= now ? 'Time to recall it' : 'Practised recently',due:dueAt <= now,priority:dueAt <= now ? 0 : 1,dueAt};
  }).sort((a,b)=>a.priority-b.priority || a.dueAt-b.dueAt);
}
export function normalizeHub(raw) {
  const source=raw && typeof raw === 'object' ? raw : {};
  const rows=(value,mapper)=>Array.isArray(value) ? value.filter(item=>item && typeof item === 'object' && typeof item.id === 'string').slice(-100).map(mapper) : [];
  return {
    course:clean(source.course,100),
    tasks:rows(source.tasks,item=>({id:clean(item.id,80),title:clean(item.title,160),subject:clean(item.subject,80),due:validDate(item.due) ? item.due : '',minutes:Math.max(5,Math.min(180,Number(item.minutes)||15)),lessonId:clean(item.lessonId,80),done:item.done===true})).filter(item=>item.title),
    notes:rows(source.notes,item=>({id:clean(item.id,80),title:clean(item.title,120),expected:clean(item.expected,1500),observed:clean(item.observed,1500),hypothesis:clean(item.hypothesis,1500),test:clean(item.test,1500),lessonId:clean(item.lessonId,80),resolved:item.resolved===true,at:clean(item.at,40)})).filter(item=>item.title)
  };
}

export function initStudentHub({getCatalog,getJournal,startLesson,beforeDictation,prepareQuestion,getQuestionDraft}) {
  const $=selector=>document.querySelector(selector);
  let state=normalizeHub(null);
  try {state=normalizeHub(JSON.parse(localStorage.getItem(storageKey) || '{}'));} catch {}
  let editingTask,editingNote,recognition,generation=0;
  const status=(text,scope)=>{
    $('#hub-status').textContent=text;
    if(scope && $('#'+scope+'-status')) $('#'+scope+'-status').textContent=text;
  };
  const save=scope=>{
    try {localStorage.setItem(storageKey,JSON.stringify(state));status('Saved on this browser.',scope);return true;}
    catch {status('This browser could not save your changes. Your form is kept. Export existing notes before leaving.',scope);return false;}
  };
  function lessonOptions(selector,value='') {
    const element=$(selector);
    const current=value || element.value;
    element.innerHTML='<option value="">No linked experiment</option>'+getCatalog().map(lesson=>`<option value="${escape(lesson.id)}">${escape(lesson.language)} · ${escape(lesson.title)}</option>`).join('');
    element.value=current;
  }
  function refresh() {
    const catalog=getCatalog();
    const queue=revisionQueue(catalog,getJournal());
    const due=queue.filter(item=>item.due);
    const open=state.tasks.filter(item=>!item.done);
    $('#desk-stats').innerHTML=`<div><strong>${open.length}</strong><span>Open study tasks</span></div><div><strong>${due.length}</strong><span>Experiments to revisit</span></div><div><strong>${getJournal().length}</strong><span>Completed attempts</span></div>`;
    const next=due[0] || queue.find(item=>item.status === 'Not tried yet') || queue[0];
    $('#today-practice').innerHTML=next ? `<span class="section-kicker">YOUR NEXT SMALL STEP</span><h3>${escape(next.title)}</h3><p>${escape(next.status)} · ${escape(next.language)}. Make a prediction before opening the trace.</p><button class="primary" data-study-lesson="${escape(next.id)}">${next.due ? 'Explain it again' : 'Start this experiment'} ↗</button>` : '<p>Your practice recommendation will appear when experiments load.</p>';
    const rows=[...state.tasks].sort((a,b)=>Number(a.done)-Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999'));
    $('#task-list').innerHTML=rows.length ? rows.map(task=>`<article class="study-task ${task.done?'is-done':''}"><button class="task-toggle" data-toggle-task="${escape(task.id)}" aria-label="${task.done?'Reopen':'Complete'} ${escape(task.title)}" aria-pressed="${task.done}">${task.done?'✓':'○'}</button><div><strong>${escape(task.title)}</strong><p>${escape(task.subject || 'My course')} · ${task.minutes} min <span class="task-date ${taskTiming(task)==='Overdue'?'overdue':''}">${escape(taskTiming(task))}</span></p></div><button class="plain" data-edit-task="${escape(task.id)}">Edit</button>${catalog.some(lesson=>lesson.id===task.lessonId) ? `<button class="plain" data-study-lesson="${escape(task.lessonId)}">Practise ↗</button>` : ''}</article>`).join('') : '<div class="study-empty"><span>01</span><h3>Give next week a little shape.</h3><p>Add a real lab, assignment or viva from your timetable. Keep the next step small.</p></div>';
    $('#review-queue').innerHTML=queue.length ? queue.map(item=>`<article class="review-card"><span class="review-status ${item.due?'is-due':''}">${escape(item.status)}</span><h3>${escape(item.title)}</h3><p>${escape(item.concept)} · ${escape(item.language)}</p><button class="outline" data-study-lesson="${escape(item.id)}">${item.due?'Recall, then check':'Open experiment'} ↗</button></article>`).join('') : '<p>Load the experiments above to see your revision queue.</p>';
    $('#debug-list').innerHTML=state.notes.length ? [...state.notes].reverse().map(note=>`<article class="debug-entry"><div><span class="review-status">${note.resolved?'Resolved by you':'Work in progress'}</span><h3>${escape(note.title)}</h3></div><dl><dt>Expected</dt><dd>${escape(note.expected)}</dd><dt>Observed</dt><dd>${escape(note.observed)}</dd><dt>My hypothesis</dt><dd>${escape(note.hypothesis)}</dd><dt>My next test</dt><dd>${escape(note.test)}</dd></dl><div class="debug-entry-actions"><button class="plain" data-edit-note="${escape(note.id)}">Edit note</button><button class="plain" data-prepare-note="${escape(note.id)}">Prepare a question ↗</button><button class="plain" data-resolve-note="${escape(note.id)}">${note.resolved?'Reopen':'Mark resolved'}</button>${catalog.some(item=>item.id===note.lessonId)?`<button class="plain" data-study-lesson="${escape(note.lessonId)}">Related experiment ↗</button>`:''}</div></article>`).join('') : '<p class="study-empty-note">Your first debugging discovery goes here. Save the reasoning you want to remember before the next lab.</p>';
    lessonOptions('#task-lesson');lessonOptions('#debug-lesson');
    document.querySelectorAll('[data-study-lesson]').forEach(button=>button.onclick=()=>startLesson(button.dataset.studyLesson));
    document.querySelectorAll('[data-toggle-task]').forEach(button=>button.onclick=()=>{const task=state.tasks.find(item=>item.id===button.dataset.toggleTask);task.done=!task.done;if(!save('task'))task.done=!task.done;refresh();});
    document.querySelectorAll('[data-edit-task]').forEach(button=>button.onclick=()=>{
      stopVoice();
      const task=state.tasks.find(item=>item.id===button.dataset.editTask);editingTask=task.id;
      for (const [key,id] of [['title','task-title'],['subject','task-subject'],['due','task-due'],['minutes','task-minutes'],['lessonId','task-lesson']]) $('#'+id).value=task[key];
      $('#save-task').textContent='Save changes ↗';$('#cancel-task').hidden=false;$('#task-title').focus();
    });
    document.querySelectorAll('[data-edit-note]').forEach(button=>button.onclick=()=>{
      stopVoice();
      const note=state.notes.find(item=>item.id===button.dataset.editNote);editingNote=note.id;
      for (const key of ['title','expected','observed','hypothesis','test']) $('#debug-'+key).value=note[key];
      $('#debug-lesson').value=note.lessonId;$('#save-debug').textContent='Save changes ↗';$('#cancel-debug').hidden=false;$('#debug-title').focus();
    });
    document.querySelectorAll('[data-prepare-note]').forEach(button=>button.onclick=()=>{stopVoice();const note=state.notes.find(item=>item.id===button.dataset.prepareNote);if(note)prepareQuestion?.(note);});
    document.querySelectorAll('[data-resolve-note]').forEach(button=>button.onclick=()=>{const note=state.notes.find(item=>item.id===button.dataset.resolveNote);note.resolved=!note.resolved;if(!save('debug'))note.resolved=!note.resolved;refresh();});
  }
  $('#course-label').value=state.course;
  $('#course-form').onsubmit=event=>{
    event.preventDefault();const previous=state.course;state.course=clean($('#course-label').value,100);
    if(!save('course')){state.course=previous;return;}
    if(!$('#task-subject').value || $('#task-subject').value===previous)$('#task-subject').value=state.course;
  };
  $('#task-subject').value=state.course;
  function resetTask() {stopVoice();editingTask=null;$('#task-form').reset();$('#task-subject').value=state.course;$('#save-task').textContent='Add to my week ↗';$('#cancel-task').hidden=true;}
  $('#task-form').onsubmit=event=>{
    event.preventDefault();
    stopVoice();
    if(!editingTask && state.tasks.length>=100){status('Your planner has 100 tasks. Edit an existing task instead of adding another.','task');return;}
    const task={id:editingTask || crypto.randomUUID(),title:clean($('#task-title').value,160),subject:clean($('#task-subject').value,80),due:$('#task-due').value,minutes:Number($('#task-minutes').value),lessonId:$('#task-lesson').value,done:state.tasks.find(item=>item.id===editingTask)?.done || false};
    if (!task.title || task.due && !validDate(task.due)) return;
    const previous=state.tasks;state.tasks=normalizeHub({...state,tasks:[...state.tasks.filter(item=>item.id!==task.id),task]}).tasks;
    if(!save('task')){state.tasks=previous;return;}resetTask();refresh();
  };
  $('#cancel-task').onclick=resetTask;
  function resetDebug(){stopVoice();editingNote=null;$('#debug-form').reset();$('#save-debug').textContent='Save my reasoning ↗';$('#cancel-debug').hidden=true;}
  $('#debug-form').onsubmit=event=>{
    event.preventDefault();
    stopVoice();
    if(!editingNote && state.notes.length>=100){status('Your notebook has 100 notes. Edit an existing note instead of adding another.','debug');return;}
    const prior=state.notes.find(item=>item.id===editingNote);
    const note={id:editingNote || crypto.randomUUID(),at:prior?.at || new Date().toISOString(),resolved:prior?.resolved || false,lessonId:$('#debug-lesson').value};
    for(const key of ['title','expected','observed','hypothesis','test'])note[key]=clean($('#debug-'+key).value,key==='title'?120:1500);
    if(!note.title || !note.expected || !note.observed || !note.hypothesis || !note.test)return;
    const previous=state.notes;state.notes=normalizeHub({...state,notes:[...state.notes.filter(item=>item.id!==note.id),note]}).notes;
    if(!save('debug')){state.notes=previous;return;}resetDebug();refresh();
  };
  $('#cancel-debug').onclick=resetDebug;
  $('#export-study-kit').onclick=()=>{
    const blob=new Blob([JSON.stringify({product:'Pehla Farq',version:1,exportedAt:new Date().toISOString(),study:state,journal:getJournal(),questionDraft:getQuestionDraft?.() || null},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='pehla-farq-study-kit.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Study kit downloaded. Keep it with your lab notes.');
  };
  function stopVoice(){generation++;if(recognition){recognition.abort();recognition=null;}document.querySelectorAll('[data-dictate]').forEach(button=>{button.textContent=button.dataset.label;button.setAttribute('aria-pressed','false');});}
  document.querySelectorAll('[data-dictate]').forEach(button=>{
    button.dataset.label=button.textContent;
    button.onclick=()=>{
      const field=$('#'+button.dataset.dictate);
      const say=message=>{
        if(field.closest('#clinic-form'))$('#clinic-status').textContent=message;
        else status(message,field.closest('#task-form')?'task':field.closest('#debug-form')?'debug':undefined);
      };
      if(button.getAttribute('aria-pressed')==='true'){stopVoice();say('Recording stopped. Review the words before saving.');return;}
      stopVoice();beforeDictation?.();
      if(field.disabled){say('Enable this field before dictating into it.');return;}field.focus();
      const SpeechRecognition=window.SpeechRecognition || window.webkitSpeechRecognition;
      if(!SpeechRecognition){say('Answer field focused. Use Wispr Flow dictation or type your thought, then review and save.');return;}
      let failed=false;const current=++generation,base=field.value,instance=new SpeechRecognition();recognition=instance;
      instance.lang=$('#language')?.value==='hi'?'hi-IN':'en-IN';instance.interimResults=true;instance.continuous=false;
      button.textContent='Stop recording';button.setAttribute('aria-pressed','true');say('Listening. Review the words before saving. You can also dictate with Wispr Flow into any field.');
      instance.onresult=event=>{if(current!==generation)return;const words=Array.from(event.results,result=>result[0].transcript).join(' ');field.value=[base,words].filter(Boolean).join(' ').slice(0,field.maxLength>0?field.maxLength:1500);field.dispatchEvent(new Event('input',{bubbles:true}));};
      instance.onerror=()=>{if(current!==generation)return;failed=true;say('Speech could not finish. Your words are kept. Type or use Wispr Flow in this field.');};
      instance.onend=()=>{if(current!==generation)return;recognition=null;button.textContent=button.dataset.label;button.setAttribute('aria-pressed','false');if(!failed)say('Dictation ended. Review the words before saving.');};
      try{instance.start();}catch{stopVoice();say('Microphone could not start. Type or use Wispr Flow in this field.');}
    };
  });
  window.addEventListener('pagehide',stopVoice);
  for(const id of ['save-course','save-task','save-debug','export-study-kit'])$('#'+id).disabled=false;
  refresh();
  return {refresh,stopVoice};
}
