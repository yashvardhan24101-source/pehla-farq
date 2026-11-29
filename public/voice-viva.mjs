// Half-duplex conversation: the microphone opens only after the prompt finishes.
// Dependencies are injected so races and permission failures can be tested without audio.
export function createVoiceViva({recognize,speak,cancelSpeech,submit,transcript,status,event=()=>{},language=()=> 'en-IN',setTimer=setTimeout,clearTimer=clearTimeout,now=Date.now}) {
  let generation=0, mic, timer, idle, speechTimer, state='off', prompt='', finalText='', interim='', complete=false;
  const active=()=>!['off','paused','complete'].includes(state);
  const update=(next,message)=>{state=next;status(next,message);event({type:'state',state:next,at:now()});};
  function clean() {
    generation++;clearTimer(timer);clearTimer(idle);clearTimer(speechTimer);
    const old=mic;mic=null;if(old){old.onend=null;old.onerror=null;old.onresult=null;try{old.abort();}catch{}}
    cancelSpeech();
  }
  function pause(message='Paused. Edit your words or resume when ready.') {if(['off','complete'].includes(state))return;clean();update('paused',message);}
  function stop() {clean();update('off','Voice Viva stopped. You can continue by typing or using Wispr Flow.');}
  function say() {
    clean();const token=generation;
    update('speaking','Coach speaking. Read the code while you listen.');
    speechTimer=setTimer(()=>{if(token===generation)pause('Spoken prompt did not finish. Read the question and resume, or use text.');},45000);
    try {speak(prompt,()=>{
      if(token!==generation)return;clearTimer(speechTimer);
      if(complete){clean();update('complete','Viva complete. Review your result and reasoning separately.');}
      else listen();
    },()=>{if(token===generation)pause('Spoken prompts are unavailable. Read the question and continue with text or Wispr Flow.');});}
    catch {if(token===generation)pause('Spoken prompts could not start. Continue with text or Wispr Flow.');}
  }
  async function send(text) {
    if(state!=='listening'||!text.trim())return;
    clean();const token=generation;
    const command=text.trim().toLowerCase().replace(/[.!?।]+$/u,'');
    if(['pause','pause viva','ruko','रुको'].includes(command)){transcript('');return pause();}
    if(['stop viva','end viva'].includes(command)){transcript('');return stop();}
    if(['repeat question','repeat','phir se'].includes(command)){transcript('');return say();}
    update('submitting','Saving your words…');const started=now();
    event({type:'turn-submitted',at:started});
    let result;try{result=await submit(text);}catch{}
    if(token!==generation)return;
    event({type:'turn-returned',at:now(),durationMs:now()-started,ok:Boolean(result?.ok),stage:result?.stage});
    if(!result?.ok)return pause('Your answer could not be saved. Review the text and press Send to retry.');
    prompt=result.prompt;complete=Boolean(result.complete);say();
  }
  function listen() {
    clean();const token=generation;finalText='';interim='';
    try {mic=recognize();}catch{return pause('Browser microphone unavailable. Use Wispr Flow or type your answer.');}
    const instance=mic;instance.lang=language();instance.continuous=true;instance.interimResults=true;
    update('starting','Opening microphone. Allow access in your browser, or pause and use text.');
    instance.onstart=()=>{if(token===generation)update('listening','Listening. Finish your thought; a short pause sends your words. Say “pause viva” to pause.');};
    instance.onresult=e=>{
      if(token!==generation)return;clearTimer(timer);finalText='';interim='';
      for(const result of e.results) {if(result.isFinal)finalText+=result[0].transcript+' ';else interim+=result[0].transcript+' ';}
      const full=(finalText+interim).trim();transcript(full.slice(0,1000));
      if(full.length>1000)return pause('That answer is longer than 1,000 characters. Review and shorten the text before sending.');
      if(finalText.trim()&&!interim.trim())timer=setTimer(()=>{if(token===generation)send(finalText.trim());},2200);
    };
    instance.onerror=e=>{
      if(token!==generation)return;event({type:'recognition-error',error:e.error,at:now()});
      const messages={'not-allowed':'Microphone permission was denied. Enable it or use text / Wispr Flow.',network:'Speech connection failed. Your transcript is kept.','no-speech':'No clear speech was captured. Move somewhere quieter and resume.','audio-capture':'No microphone was found. Connect one or use text.','language-not-supported':'This recognition language is unavailable. Use text or Wispr Flow.'};
      pause(messages[e.error]||'Recognition stopped. Review your transcript before resuming.');
    };
    instance.onend=()=>{
      if(token!==generation)return;
      if(finalText.trim()&&!interim.trim()) {clearTimer(idle);}
      else pause('Listening ended before a complete answer. Your words are kept; edit and send, or resume.');
    };
    idle=setTimer(()=>{if(token===generation)pause('Take your time. Listening paused after 45 seconds; review your text before resuming.');},45000);
    try{instance.start();}catch{if(token===generation)pause('Could not start the microphone. Use text or Wispr Flow.');}
  }
  return {
    start(text){prompt=text;complete=false;event({type:'viva-start',at:now()});say();},
    pause,stop,
    resume(text){if(state!=='paused')return;prompt=text||prompt;complete=false;say();},
    speakNow(){if(state==='speaking'&&!complete)listen();},
    repeat(){if(active())say();},
    isActive:active,getState:()=>state
  };
}
