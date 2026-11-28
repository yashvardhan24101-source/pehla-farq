import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDoubt,doubtChecklist,buildHelpRequest,doubtFromNote} from '../public/doubt-clinic.mjs';

test('a planned notebook test is never presented as a change actually tried',()=>{
  const draft=doubtFromNote({title:'Loop reset',expected:'Two readings',observed:'One reading',hypothesis:'The list is recreated',test:'Move initialisation above the loop'},{languageId:'python'});
  assert.equal(draft.tried,'');assert.equal(draft.notTried,false);assert.equal(draft.reproduced,false);
  const brief=buildHelpRequest(draft);
  assert.match(brief,/My next planned test — not yet an attempted fix/);
  assert.doesNotMatch(brief,/## What I have actually tried/);
  assert.equal(doubtChecklist(draft).find(item=>item.field==='tried').included,false);
});

test('a reproducibility statement needs an explicit student report and a pasted example',()=>{
  assert.equal(normalizeDoubt({reproduced:true,observed:'Error'}).reproduced,false);
  assert.equal(normalizeDoubt({code:'print(x)',observed:'NameError'}).reproduced,false);
  assert.match(buildHelpRequest({code:'print(x)',observed:'NameError',reproduced:true}),/Student reports rerunning/);
  assert.doesNotMatch(buildHelpRequest({code:'print(x)',observed:'NameError'}),/Student reports rerunning/);
});

test('code indentation and embedded fences survive markdown export without breaking the code block',()=>{
  const code='    print("```example```")\n';
  const brief=buildHelpRequest({language:'python',code});
  assert.ok(brief.includes('````python\n'+code+'\n````'));
  assert.equal(normalizeDoubt({code}).code,code);
  assert.equal(normalizeDoubt({code:'   \n'}).code,'');
});

test('context completeness permits honest early help and never becomes a correctness score',()=>{
  const draft={goal:'Read two readings',language:'c',environment:'GCC on Windows',code:'int main(void) { return 0; }',expected:'Two readings',observed:'Only one reading',notTried:true,question:'Which line resets the value?'};
  assert.equal(doubtChecklist(draft).filter(item=>item.included).length,8);
  assert.match(buildHelpRequest(draft),/I have not tried a change yet/);
  assert.match(buildHelpRequest(draft),/not a check of code correctness or reproducibility/);
  assert.equal(normalizeDoubt({language:'<script>',notTried:'true',code:42}).language,'');
  assert.equal(normalizeDoubt({notTried:'true'}).notTried,false);
});

test('concept questions can explicitly omit code without implying reproduction',()=>{
  const draft=normalizeDoubt({goal:'Understand const',language:'javascript',environment:'Class notes',noCode:true,code:'old example',expected:'A fixed binding',observed:'An array can still change',notTried:true,question:'How is mutation different from reassignment?',reproduced:true});
  assert.equal(doubtChecklist(draft).filter(item=>item.included).length,8);
  assert.equal(draft.reproduced,false);
  const brief=buildHelpRequest(draft);
  assert.match(brief,/does not need a code example/);
  assert.doesNotMatch(brief,/old example/);
});
