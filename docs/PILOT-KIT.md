# Voice Viva test kit

## Evidence status

There are currently **zero recruited student participants and zero real speech samples collected by the team**. [The agent review](SIMULATED-STUDENT-REVIEW.md) and [its scripted outputs](simulated-student-results.json) are simulations using text turns. They are useful for finding interaction and tutoring-rule problems, but cannot establish recognition accuracy, student benefit, adoption, or exam readiness.

The Voice Viva controller tests inject microphone/TTS events. They verify ordering, cancellation, failures and retries without recording audio. Do not present them as accent or noise benchmarks.

## Run a genuine student session later

1. Explain the purpose: testing a prototype, not judging the student. Participation is optional. Do not enter names, roll numbers or private source code. Obtain permission before watching or recording a screen. Do not record audio unless the participant separately agrees; the app itself does not retain audio.
2. Use the live demo in a browser with speech recognition and spoken prompts. Select a lesson, then **Start Voice Viva**. Read the microphone/data notice. Optionally expand **Optional test record**, select **Real student participant**, and accurately report the noise setting. Without a real consenting participant, use **Builder / self-test** or **Simulated agent test**.
3. Read the code. Give an honest prediction and reason. When the coach reads its interpretation, correct it if needed; otherwise confirm. Inspect the trace, request the change and attempt the fresh example without coaching from the observer.
4. Try pausing, editing a transcript, sending the correction and resuming. Test English and Hinglish separately. Report the actual browser, device, accent/language preference and actual noise setting in observer notes. Do not infer accent accuracy from passing text turns.
5. Expand **Test evidence** and export the latest record before starting another. Ask: What felt confusing? Did the replay explain something your output alone did not? Would you use this before your next lab, and why? Keep feedback verbatim with consent, anonymised.

## Five task variants

| Task | Observe |
|---|---|
| Cart backup, Hinglish prediction, then correct a misheard number | Does explicit confirmation prevent unwanted grading? |
| Missing readings: correct number, incorrect reset explanation | Does the learner notice the result/reason distinction? |
| C++ vector copy → reference | Can the learner explain how the copy differs from a reference? |
| CSS box sizing | Can the learner reconcile calculated and browser-measured width? |
| Teach the coach | Does a binding-only answer lead to a useful clarification about mutation? |

Use two fresh, uncoached questions if measuring learning across attempts. The built-in initial and transfer cases differ and cannot, by themselves, prove causal learning gains.

## Export and analysis

The optional record stays on the browser under `pehla-farq-pilot-v1`. Only the latest run is kept. It contains a random run ID, self-declared provenance/setting, lesson/language, controller events, request durations, failures, and initial/fresh result and reason checks. It excludes names, session tokens, audio and transcript text. The regular lesson server still saves submitted text and progress. Clearing the test record does not delete those server records.

`human-participant` is a self-reported label, not identity verification. Keep observer notes and consent separately. Aggregate real participants, builder self-tests and agent simulations separately. Count incomplete attempts and errors; do not discard failures. Export does not automatically send data to the team.

```sh
node tools/summarize-pilot.mjs path/to/export1.json path/to/export2.json
```

The summary reports recorded operational events, never student improvement or speech word-error rate. Request duration covers the app API call; it is not end-to-end speech latency. Browser/manual operations outside Voice Viva are not comprehensive telemetry.
