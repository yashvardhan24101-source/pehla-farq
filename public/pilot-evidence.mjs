// Local operational evidence. No audio, transcripts, session credentials or names.
export function createPilotEvidence({storage,now=Date.now,id=()=>crypto.randomUUID()}={}) {
  const key='pehla-farq-pilot-v1';let run;
  try {const saved=JSON.parse(storage?.getItem(key)||'null');if(saved?.schema===1&&Array.isArray(saved.events))run=saved;}catch{}
  const save=()=>{try{storage?.setItem(key,JSON.stringify(run));return true;}catch{return false;}};
  return {
    start(kind,context={}) {
      if(!['self-test','human-participant','simulated-agent'].includes(kind))throw new Error('Choose evidence provenance');
      run={schema:1,id:id(),kind,startedAt:new Date(now()).toISOString(),context:{lessonId:context.lessonId??null,language:context.language??null,noise:context.noise??null},events:[],result:null};return save();
    },
    record(item) {
      if(!run)return;
      const safe={};for(const k of ['type','state','at','durationMs','ok','stage','error'])if(item[k]!==undefined)safe[k]=item[k];
      run.events.push(safe);run.events=run.events.slice(-1000);save();
    },
    finish(summary) {if(run){run.result={initialOutput:Boolean(summary.before?.outputCorrect),initialReason:Boolean(summary.before?.reasonCorrect),freshOutput:Boolean(summary.after?.outputCorrect),freshReason:Boolean(summary.after?.reasonCorrect)};save();}},
    get:()=>run?structuredClone(run):null,
    clear(){run=null;try{storage?.removeItem(key);}catch{}}
  };
}
