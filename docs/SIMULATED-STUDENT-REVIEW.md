# Simulated first-year student review

**Provenance: simulated agent review, not a student study.** Five fictional first-year personas were used to critique the product and exercise its deterministic text engine. There were **zero human participants and zero audio samples**. No real classroom, accent, noisy-room, microphone, learning-gain or completion-time measurement was performed. The personas and answers below were authored for testing; they are not quotations from students.

The user could not currently recruit students and requested an agent acting as a first-year student. This is useful for finding product friction and regression cases. It cannot replace independent student validation or be presented as five students testing the product.

## Method and reproducible outputs

- Read `public/index.html`, `public/app.js`, `public/student-hub.mjs`, `public/doubt-clinic.mjs`, the deterministic tutor and existing product/demo documentation.
- Applied each scripted text turn directly to the exported `createLesson` / `applyTurn` functions with the repository's actual lesson JSON fixtures. The resulting prompts, stages, claims and summaries are preserved in [simulated-student-results.json](simulated-student-results.json), with provenance `simulated-agent-text`.
- Reviewed the planner, notebook, Clinic and export code statically. These parts were not browser walkthroughs in this review. Predicted confusion is identified as a hypothesis, not observed human behaviour.
- Existing tests supplied fixture context, including the fresh answers. Consequently, a scripted correct fresh answer is a functional check, **not evidence of learning**. These cases are not an independent benchmark or a representative sample of students.

## Five scripted walkthroughs

### 1. “English mein explain karna difficult hai; Hinglish bol sakta hoon?”

**Fictional context:** A student understands an example in class but hesitates during an oral explanation. Their course uses Python. Their task is to correct what the tool thinks they meant before revealing execution.

**Script:** Open Cart backup. Submit “Do nahi, ek, kyunki backup ek alag copy hai.” Reject the interpretation with “nahi”, then say “Do kyunki dono ek hi list ko point kar rahe hain.” Confirm with “haan”, compare a copy, then submit and confirm the scripted fresh explanation.

**Actual text-engine output:** The first self-correction produces a confirmation for one item and the copy explanation. “nahi” returns to prediction. The corrected Hinglish answer is interpreted as two items sharing one list, still requiring confirmation. Only “haan” reveals the replay. The scripted route reaches `complete` with a matching fresh result and reason.

**Student-view critique:** Confirmation is a strong feature: a bad transcript or wrong interpretation can be corrected without being graded first. The initial review found speech spread across language, input mode, read-aloud, microphone and autosend controls. The follow-up build now adds a separate Voice Viva entry point with explicit speaking/listening/paused states, while retaining interpretation confirmation. The old timer is now labelled “Timed thinking”, avoiding a claim that it is an oral conversation. The scripted result does not establish that a microphone recognises this Hinglish sentence.

### 2. “Kal loops lab hai; do readings aani chahiye na?”

**Fictional context:** A student has a lab tomorrow and expects state to accumulate automatically. Their tasks are to plan preparation and discover why the second iteration loses the first reading.

**Script:** In My week, draft a task such as “Prepare loops lab”, choose the student's real due date, and link The missing readings. In the text engine, first submit “I think both readings will stay”, then an explicit two-readings accumulation explanation. Confirm, move the reset outside the loop, and attempt the fresh case with “seven because the total carries the previous values.”

**Actual text-engine output:** The vague first turn remains at `predict` and asks for a count. The explicit misconception reaches confirmation and replay. The fresh numerical prediction is correct, but its causal explanation is wrong: the final summary keeps `after.outputCorrect: true` and `after.reasonCorrect: false`, with `transferCorrect: false`.

**Static product check:** Linked tasks can launch the chosen lesson. Due dates organise the list; there is no background reminder. This boundary is already stated in the form. Dictation status for task and notebook forms was previously written only to the distant Study kit status element. This review moves it beside the active form, while retaining the common status.

**Student-view critique:** A correct number can hide a misconception. Keep the result/reason distinction prominent instead of congratulating the student on the number alone. Do not turn this scripted misconception into a claim that a real student learned from the app.

### 3. “Python mein same tha; C++ mein vector alag kyun?”

**Fictional context:** A student brings a reference-sharing assumption into a C++ lab. Their tasks are to understand the boundary and save an unresolved question about their own code.

**Script:** Open A vector backup. Predict “two because backup is a reference”, confirm, bind a reference, then submit “two because the parameter is passed by value” for the fresh function example and confirm. Afterwards, draft a notebook entry separating expected output, observed output, a hypothesis and one planned test for a personal program.

**Actual text-engine output:** The initial incorrect reference explanation reaches replay only after confirmation. The comparison shows the reference intervention. The scripted fresh value-parameter explanation reaches `complete`; the summary records an incorrect initial model and a matching fresh explanation.

**Static product check:** The notebook saves the student's own hypothesis and planned test; it does not execute or diagnose pasted programs. All five main notebook fields are required. “Mark resolved” is student-reported, not proof that the fix worked.

**Student-view critique:** For a beginner, it may be hard to supply a hypothesis immediately. A short, concrete example beside that field could help them start without implying the app knows the cause. Avoid promising broad C support: the current verified catalog includes C++, but no C lessons, even though the Clinic can prepare a C question. Retain a clear catalog scope statement.

### 4. “Card ki width 200 hai, phir bahar kaise ja raha hai?”

**Fictional context:** A student builds a club website and expects the declared CSS width to be the outside width. Their tasks are to inspect a measured example and formulate a question for a senior.

**Script:** Open The overflowing card. Predict “200 because the width already includes padding and border”, confirm, switch to border-box, then submit and confirm “160 because border box includes padding and border” in the fresh case. For a separate personal bug, prepare a Clinic request including browser/runtime, code, expected result and actual measured output.

**Actual text-engine output:** The initial width model is recorded as wrong after confirmation; comparison and fresh stages complete. The fresh scripted explanation matches the border-box case. This direct engine run did not render or measure a CSS element; browser pixel measurements belong to a separate browser test.

**Static product check:** Clinic code is text context, not executable input. “Help me add the next detail” focuses the next missing field. A conceptual doubt can explicitly opt out of code context. The eight-item count already says that it measures included context, not correctness. A pure-function notebook-import check also confirmed that a hypothesis and next planned test are exported under their own headings rather than as attempted fixes; missing runtime, code, actual attempt and specific question remain visible.

**Student-view critique:** “Doubt Clinic” could sound like an instant debugging service. Keep the local description “Build your help request” near its first action. Copy/download prepares a question; it does not find a senior or send a reply. Keep that distinction visible in the demo.

### 5. “Mujhe const rule yaad hai, but viva mein reason kaise bolun?”

**Fictional context:** A student knows a memorised JavaScript definition but has not connected it to array mutation. Their tasks are to challenge the coach, attempt a fresh explanation and retain the record for revision.

**Script:** Open Teach the coach. Submit “two because const prevents reassignment.” Then expand it to “two because push changes the contents but the variable still points to the same array.” Confirm, compare reassignment with let, and submit and confirm “one because const prevents reassignment” for the fresh caught-error case. Afterwards, open the journal and export the study kit.

**Actual text-engine output:** The binding-only initial explanation stays at `predict`; the prompt asks why push can change the array's contents. The expanded answer reaches confirmation. Comparison and the scripted fresh case finish normally. This checks that a keyword alone does not satisfy the intended explanation.

**Static product check:** Latest completed attempts drive revision suggestions; unsuccessful fresh cases are immediately eligible and successful ones are suggested after three days. A kit download includes local study data, journal and latest Clinic draft. There is no backup import or cross-device sync UI. The initial review found silent journal localStorage failures. The follow-up build now reports “Lesson saved on server · local journal could not save” instead. The in-memory record can still be exported through the existing journal or study kit controls; a failed local write does not become a successful backup.

**Student-view critique:** This is the strongest distinctive exercise because the student must explain a correction rather than receive an answer. Do not label it an independent LLM error; the wrong claim is deliberately authored. Keep the local-save warning and export controls easy to find.

## Priorities for the build

1. **One clear Voice Viva entry point.** Added in the follow-up build, alongside the renamed “Timed thinking” tab. Keep its speaking/listening/paused states and correction controls explicit. Real-device microphone/network behaviour still needs testing. Never claim noise or accent robustness from these text tests.
2. **Keep feedback beside the action.** The task/debug dictation status fix is included in this review. A student should not need to scroll to the bottom to learn whether recording stopped.
3. **Make local saving failures visible.** The follow-up build handles journal persistence failure with a visible server/local distinction. Retain access to export while the in-memory record is available. No successful-write claim should be inferred from a server save alone.
4. **Protect the main study task.** Lead with a recommended experiment and a clear return path. Add page length only when it helps a concrete task. Avoid asking a first-time student to understand six product sections before explaining one program.
5. **Make course fit and backups honest.** Say which lesson languages/topics exist. Export is useful, but a later restore feature is needed before promising portable backups or multi-device continuity.

## What may be claimed

“We ran five scripted, fictional student-persona text walkthroughs and recorded the tutor's actual states. These exercised correction, clarification, misconception feedback, language boundaries and fresh-case checks. The review also found local feedback and persistence issues.”

Do not claim “five students validated the app”, an observed learner success percentage, measured time savings, speech accuracy, learning improvement, or a predicted hackathon placement. No real participant results have been collected. A later voluntary real-device pilot should include quiet/noisy conditions, preferred language, permission denial, transcript correction, an uncoached fresh case, delayed recall and reasons for abandonment.

## Checks for the small feedback fix

`node --check public/student-hub.mjs` passed. All three existing `tests/student-hub.test.mjs` tests passed. These are syntax and data-logic checks; they do not measure the usability of the browser dictation controls.
