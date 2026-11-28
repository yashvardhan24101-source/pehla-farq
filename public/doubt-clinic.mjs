const key='pehla-farq-doubt-clinic-v1';
const text=(value,max)=>typeof value==='string'?value.slice(0,max).trim():'';
export const clinicLanguages={python:'Python',c:'C',cpp:'C++',javascript:'JavaScript',css:'CSS',other:'Other'};
export function normalizeDoubt(raw={}) {
  const source=raw && typeof raw==='object'?raw:{};
  const result={};
  for(const [field,max] of Object.entries({goal:1000,environment:300,code:5000,input:1000,expected:1500,observed:1500,tried:1500,question:1000,hypothesis:1500,nextTest:1500,sourceNote:120}))result[field]=text(source[field],max);
  result.code=typeof source.code==='string' && source.code.trim() ? source.code.slice(0,5000) : '';
  result.language=Object.hasOwn(clinicLanguages,source.language)?source.language:'';
  result.notTried=source.notTried===true;
  result.noCode=source.noCode===true;
  result.reproduced=source.reproduced===true && !result.noCode && Boolean(result.code && result.observed);
  return result;
}
export function doubtChecklist(raw) {
  const draft=normalizeDoubt(raw);
  return [
    {field:'goal',label:'Goal',included:Boolean(draft.goal),prompt:'What are you trying to make the program do?'},
    {field:'language',label:'Language',included:Boolean(draft.language),prompt:'Which language are you using?'},
    {field:'environment',label:'Runtime or compiler',included:Boolean(draft.environment),prompt:'Where did you run it? Include the compiler or runtime and version if you know it.'},
    {field:'code',label:'Code context',included:draft.noCode || Boolean(draft.code),prompt:'Paste a small example, or choose “This question does not need a code example” if your doubt is conceptual.'},
    {field:'expected',label:'Expected result',included:Boolean(draft.expected),prompt:'What result did you expect? Be specific.'},
    {field:'observed',label:'Observed result',included:Boolean(draft.observed),prompt:'What actually happened? Include the exact error or output.'},
    {field:'tried',label:'Attempt described',included:draft.notTried || Boolean(draft.tried),prompt:'What change have you actually tried? It is okay to say you have not tried a change yet.'},
    {field:'question',label:'Specific question',included:Boolean(draft.question),prompt:'What is the one thing you want your senior or teacher to explain?'}
  ];
}
export function buildHelpRequest(raw) {
  const draft=normalizeDoubt(raw),lines=[];
  const add=(heading,value)=>{if(value)lines.push(`## ${heading}`,value,'');};
  lines.push(`# Help with: ${draft.goal.split('\n')[0].slice(0,150) || 'my programming question'}`,'');
  add('My question',draft.question);
  add('What I am trying to do',draft.goal);
  add('Language',clinicLanguages[draft.language]);
  add('Where I ran it',draft.environment);
  if(draft.noCode)add('Code applicability','This question does not need a code example (student-selected).');
  else if(draft.code){
    const longest=Math.max(0,...(draft.code.match(/`+/g)||[]).map(run=>run.length));
    const fence='`'.repeat(Math.max(3,longest+1));
    add('Small code example',`${fence}${draft.language==='other'?'':draft.language}\n${draft.code}\n${fence}`);
  }
  add('Exact input, if applicable',draft.input);
  add('Expected result',draft.expected);
  add('Observed result or exact error',draft.observed);
  add('What I have actually tried',draft.notTried?'I have not tried a change yet.':draft.tried);
  add('My hypothesis — not verified',draft.hypothesis);
  add('My next planned test — not yet an attempted fix',draft.nextTest);
  lines.push('## Reproduction status',draft.reproduced?'Student reports rerunning the pasted example with the same behaviour.':'Not confirmed by the student.','');
  const missing=doubtChecklist(draft).filter(item=>!item.included).map(item=>item.label);
  lines.push('## Context still to add',missing.length?missing.join(', '):'All eight context fields are included. This is not a check of code correctness or reproducibility.');
  return lines.join('\n');
}
export function doubtFromNote(note,lesson) {
  return normalizeDoubt({goal:note.title,language:lesson?.languageId,expected:note.expected,observed:note.observed,hypothesis:note.hypothesis,nextTest:note.test,sourceNote:note.title});
}

export function initDoubtClinic({getCatalog,stopDictation}) {
  const $=selector=>document.querySelector(selector);
  let saved=normalizeDoubt(),pendingNote;
  try{saved=normalizeDoubt(JSON.parse(localStorage.getItem(key)||'{}'));}catch{}
  const fields=['goal','language','environment','code','input','expected','observed','tried','question'];
  let noteContext={hypothesis:saved.hypothesis,nextTest:saved.nextTest,sourceNote:saved.sourceNote};
  function read(){return normalizeDoubt({...Object.fromEntries(fields.map(field=>[field,$('#clinic-'+field).value])),notTried:$('#clinic-not-tried').checked,noCode:$('#clinic-no-code').checked,reproduced:$('#clinic-reproduced').checked,...noteContext});}
  function render() {
    const draft=read(),checks=doubtChecklist(draft),included=checks.filter(item=>item.included).length;
    $('#clinic-count').textContent=`${included} of 8 context items included`;
    $('#clinic-checks').replaceChildren(...checks.map(check=>{const chip=document.createElement('span');chip.className=check.included?'included':'';chip.textContent=`${check.included?'✓':'○'} ${check.label}`;return chip;}));
    const missing=checks.find(check=>!check.included);
    $('#clinic-followup').textContent=missing?.prompt || 'Read your question once as if you were the senior receiving it. Is the remaining doubt clear?';
    $('#clinic-next-detail').disabled=!missing;
    $('#clinic-tried').disabled=draft.notTried;
    $('#clinic-code').disabled=draft.noCode;
    $('#clinic-reproduced').disabled=draft.noCode || !draft.code || !draft.observed;
    if($('#clinic-reproduced').disabled)$('#clinic-reproduced').checked=false;
    $('#clinic-preview').textContent=buildHelpRequest(draft);
    $('#clinic-code-length').textContent=draft.code.length>=5000?'At the 5,000-character limit. Check that your pasted example is complete.':`${draft.code.length} / 5,000 characters`;
    const hasContent=Boolean(draft.goal || draft.question || draft.observed || draft.code);
    $('#clinic-copy').disabled=!hasContent;$('#clinic-download').disabled=!hasContent;
    $('#clinic-note-context').hidden=!noteContext.sourceNote;
    $('#clinic-source-title').textContent=noteContext.sourceNote || '';
    $('#clinic-note-hypothesis').textContent=noteContext.hypothesis || 'No hypothesis recorded.';
    $('#clinic-note-test').textContent=noteContext.nextTest || 'No next test recorded.';
    $('#clinic-draft-state').textContent=JSON.stringify(draft)===JSON.stringify(saved)?'Latest saved draft on this browser':'Draft changed · review and save';
  }
  function fill(draft){
    stopDictation?.();
    for(const field of fields)$('#clinic-'+field).value=draft[field] || '';
    $('#clinic-not-tried').checked=draft.notTried;$('#clinic-no-code').checked=draft.noCode;$('#clinic-reproduced').checked=draft.reproduced;
    noteContext={hypothesis:draft.hypothesis,nextTest:draft.nextTest,sourceNote:draft.sourceNote};render();
  }
  function save(){
    stopDictation?.();const draft=read();
    try{localStorage.setItem(key,JSON.stringify(draft));saved=draft;$('#clinic-status').textContent='Question draft saved on this browser. Review it before sharing.';render();return true;}
    catch{$('#clinic-status').textContent='Could not save on this browser. Your form is kept. Copy or download the question before leaving.';return false;}
  }
  function download(){
    stopDictation?.();const blob=new Blob([buildHelpRequest(read())],{type:'text/markdown;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='pehla-farq-help-request.md';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#clinic-status').textContent='Help request downloaded. You choose who receives it.';
  }
  $('#clinic-form').onsubmit=event=>{event.preventDefault();save();};
  $('#clinic-form').addEventListener('input',render);$('#clinic-form').addEventListener('change',render);
  $('#clinic-next-detail').onclick=()=>{
    const missing=doubtChecklist(read()).find(item=>!item.included);if(!missing)return;
    const field=$('#clinic-'+missing.field);const details=field.closest('details');if(details)details.open=true;field.focus();
  };
  $('#clinic-copy').onclick=async()=>{
    stopDictation?.();
    try{await navigator.clipboard.writeText(buildHelpRequest(read()));$('#clinic-status').textContent='Help request copied. Review it and choose where to share it.';}
    catch{download();}
  };
  $('#clinic-download').onclick=download;
  function useNote(note){fill(doubtFromNote(note,getCatalog().find(item=>item.id===note.lessonId)));$('#clinic-note-details').open=true;$('#clinic-status').textContent='Notebook context added. Your hypothesis and planned test are kept separate from changes actually tried.';pendingNote=null;$('#clinic-use-note').hidden=true;}
  $('#clinic-use-note').onclick=()=>{if(pendingNote)useNote(pendingNote);};
  $('#clinic-remove-note').onclick=()=>{stopDictation?.();noteContext={hypothesis:'',nextTest:'',sourceNote:''};render();$('#clinic-status').textContent='Linked notebook context removed. Review the remaining fields for your question, then save.';};
  $('#clinic-save').disabled=false;fill(saved);
  return {
    fromNote(note){
      stopDictation?.();
      if(fields.some(field=>Boolean(read()[field]))){pendingNote=note;$('#clinic-use-note').hidden=false;$('#clinic-status').textContent='Your current draft is kept. Copy or download it first, or choose “Use this notebook note instead” to replace the form. Only your latest saved draft is stored.';}
      else useNote(note);
      $('#doubt-clinic').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
    },
    draft:read
  };
}
