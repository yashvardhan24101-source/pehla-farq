import {readFileSync} from 'node:fs';
const paths=process.argv.slice(2);if(!paths.length){console.error('Provide exported pilot JSON files. No participant data is bundled.');process.exit(1);}
const groups={},seen=new Set();
for(const path of paths){
  const run=JSON.parse(readFileSync(path,'utf8'));
  if(run.schema!==1||!['self-test','human-participant','simulated-agent'].includes(run.kind)||!run.id||!Array.isArray(run.events))throw new Error('Invalid or unlabelled test export: '+path);
  if(seen.has(run.id))throw new Error('Duplicate run: '+path);seen.add(run.id);
  const group=groups[run.kind]??={runs:0,completed:0,recognitionErrors:0,editedTranscripts:0,submittedVoiceTurns:0,failedVoiceTurns:0,freshOutputMatched:0,freshReasonMatched:0,requestDurationsMs:[]};
  group.runs++;if(run.result){group.completed++;if(run.result.freshOutput)group.freshOutputMatched++;if(run.result.freshReason)group.freshReasonMatched++;}
  for(const e of run.events){if(e.type==='recognition-error')group.recognitionErrors++;if(e.type==='transcript-edited')group.editedTranscripts++;if(e.type==='turn-submitted')group.submittedVoiceTurns++;if(e.type==='turn-returned'){if(!e.ok)group.failedVoiceTurns++;if(Number.isFinite(e.durationMs)&&e.durationMs>=0)group.requestDurationsMs.push(e.durationMs);}}
}
console.log(JSON.stringify({notice:'Provenance is self-reported. Simulations and self-tests are not student evidence. No speech accuracy or learning gain is measured.',groups},null,2));
