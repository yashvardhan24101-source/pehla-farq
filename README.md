# Pehla Farq

A first-year programming lab companion for beginners who think aloud in English or Hinglish. Plan the next lab, keep a debugging notebook, and return to explanations worth revisiting. In the coding lab, choose Python, JavaScript, C++, or CSS, confirm a prediction, and inspect verified execution or browser geometry. A spoken code change lets you test your explanation before trying a fresh example.

## Round 2 submission

The participant's supplied rules require three items: a public GitHub repository with working Docker Compose, a Public/Unlisted YouTube walkthrough of at most 3 minutes, and a text-readable PDF pitch deck. A live link is optional. The cutoff is 30 November at 11:59 pm, and only one submission is allowed.

- [Pitch deck PDF](output/pdf/pehla-farq-round2-pitch.pdf), with [extractable text](output/pdf/pehla-farq-round2-pitch.txt).
- [Submission checklist](docs/SUBMISSION.md), [number definitions and sources](docs/NUMBERS-AND-SOURCES.md), and [original implementation scope](docs/ORIGINAL-WORK.md).
- [YouTube recording / upload draft](docs/YOUTUBE-UPLOAD.md). **The actual video and YouTube URL are still missing.**

The app needs no Python or PDF libraries to run. `tools/build_pitch_deck.py` is an optional documentation authoring tool that uses ReportLab and pypdf. The PDF is already included.

## Voice Viva and evidence

**Start Voice Viva** opens an opt-in setup for a fresh attempt of the selected lesson. The coach speaks, then listens. A final transcript and 2.2-second pause submit a turn; the lesson engine still requires confirmation before feedback. The floating controls stay available beside the code. Pause, stop, repeat, skip speech, or edit the transcript. Permissions, recognition/network failures and background tabs pause the conversation without a retry loop. Browser recognition and TTS are required; installed Wispr Flow dictation and typed input remain available separately.

Test recording is optional and local. Exports contain self-declared provenance, operational events and separate output/reason checks, without names, audio, transcript text or credentials. Submitted lesson text still persists on the lesson server. See the [test kit](docs/PILOT-KIT.md), [simulated student review](docs/SIMULATED-STUDENT-REVIEW.md), and [submission / genuine Flow recording plan](docs/SUBMISSION.md). Five agent scenarios are simulated text walkthroughs, not real students or speech accuracy evidence. No recruited student trial has been conducted.

[GitHub Actions](https://github.com/yashvardhan24101-source/pehla-farq/actions) runs the test suite on Node 24, builds and starts the actual Compose image, and verifies saved SQLite progress across a container restart. Check the run for the exact submitted commit before claiming a pass.

## Find your way around

The opening screen introduces the prediction / evidence / fresh-case loop. Use **Find a lesson or tool**, or Ctrl/Command+K, to search all experiments and study sections. Arrow keys and Enter select results; Escape closes search. A section jump keeps your unfinished answer. Choosing a new experiment starts a fresh attempt.

**Focus on this lab** keeps the code, coach and Voice Viva available while hiding the surrounding desk. Exit with the same button or Escape. A lesson cue follows the current stage, and the completion record compares your first and fresh explanations using their actual submitted words. Section navigation reflects your current position. Mobile layouts use larger form text and narrow screens use single-column experiment cards. See the [UI research and decisions](docs/UI-RESEARCH.md).

## A desk for the week

The page starts with the coding lab and links eight sections: Coding lab, Voice Viva, My desk, My week, Recall & revise, Debug notebook, Doubt Clinic, and Study kit. Add your own course label and actual deadlines instead of relying on a university-specific timetable.

- **My week:** add and edit a task, choose a due date and time estimate, optionally link an experiment, and mark the task complete or reopen it.
- **Recall & revise:** suggest the latest unsuccessful fresh cases first. A successful fresh case is suggested again after three days. Suggestions use the latest completed journal entry for each experiment, not a mastery score.
- **Debug notebook:** record expected and observed behavior, a hypothesis, and one next test. Edit your note, link an experiment, and mark it resolved yourself. The notebook does not execute arbitrary code.
- **Doubt Clinic:** turn “my code doesn't work” into a specific help request. Speak your goal and question, add your environment, code, expected/observed behavior and actual attempts, then copy or download the preview. A notebook note can prefill the context. Planned tests stay separate from attempted fixes, and linked notebook context can be removed. Conceptual questions can explicitly omit code. A checklist counts included context, not correctness. Reproduction is student-reported only. Nothing is posted automatically.
- **Study kit:** export the planner, notebook and local journal as JSON. Reference cards link to Python documentation, MDN and university study guidance.

Planner titles and debugging hypotheses support browser dictation. Wispr Flow can dictate into any focused field. Review the words before saving. Your course label, planner and notebook are local to this browser, under `pehla-farq-study-hub-v1`. They do not sync between devices. Export is a backup file; there is no automatic restore flow yet. The local planner and notebook each hold up to 100 entries. Save failures preserve the form. Deadlines organise the page and do not trigger notifications while the browser is closed.

Doubt Clinic also supports dictation for the goal and specific question. Only the latest explicitly saved draft is retained locally, under `pehla-farq-doubt-clinic-v1`. Copy or download an older draft before replacing it. The study-kit JSON includes the current Clinic draft; a help request can also be downloaded as Markdown. Pasted code is limited to 5,000 characters and is neither executed nor diagnosed by this worksheet. Browser speech accuracy still needs real-device testing.

See the [senior-student critique and evidence](docs/SENIOR-STUDENT-REVIEW.md) for why the Clinic was added and how to evaluate it.

See [the student research and campus pilot plan](docs/STUDENT-PRODUCT.md) for positioning, known gaps, pilot metrics, and invitation drafts.

After confirmation, the **Pehla Farq** panel checks the result and reasoning separately and links to the relevant execution checkpoint. Navigate the replay by saying “previous step”, “next step”, “last step”, or “farq dikhao”. You can also use the buttons. Press Ctrl+Enter (Command+Enter on Mac) to send an edited transcript. Completed reference lessons offer a new prediction in another language.

See the [demo walkthrough](docs/DEMO.md) and [repository comparison and product decisions](docs/REPO-RESEARCH.md).

## Languages and speech input

The catalog contains eight complete lesson flows. The original four Python exercises cover references, loop resets, range boundaries, and nested copies. JavaScript explores array references and spread copies. C++ explores vector values, references, and pass-by-value function parameters. CSS explores content-box and border-box sizing, with a live browser measurement. **Teach the coach** reverses the viva: correct a deliberately wrong claim about JavaScript const, inspect native execution, and distinguish mutation from reassignment in a fresh caught-error example.

Choose **Browser microphone** for browser speech recognition or **Wispr Flow dictation** to focus the same answer box for the installed Flow app. Use your configured Flow shortcut, review the dictated words, and send. For Roman-script Hindi and English, select Hinglish in Flow. This route uses the user's installed dictation application and requires no Wispr account credentials or API secrets in the website. It does not expose a Wispr transcription API or automatically detect a signed-in Flow account.

The hackathon dashboard asks builders to use Wispr Flow while developing and make the end-user task work by speech. Record actual Flow use when documenting your build. These instructions describe the supported dictation path; automated tests use text transcripts.

## Run with Docker

From this directory, with Docker and the Compose plugin installed, run:

```sh
docker compose up --build
```

Open [the lesson](http://localhost:3000/). The image serves the app and the bundled lessons on port 3000. It starts without an account, model credentials, a separate database, or a `.env` file. The first build downloads the Node base image. Compose keeps submitted turns and progress in the `pehla-farq-data` volume.

## Run directly

Use Node.js 24 or later with the built-in `node:sqlite` module. There are no npm dependencies.

```sh
node server.mjs
```

Open [localhost:3000](http://localhost:3000/). The default database is `data/sessions.sqlite`. Optional environment variables are listed in `.env.example`. To read values from a local `.env` file when running directly, use `node --env-file=.env server.mjs`. For a hosted deployment, set `HOST=0.0.0.0`, expose `PORT`, use HTTPS, and put `DB_PATH` on persistent storage. The health endpoint is [GET /api/health](http://localhost:3000/api/health).

## Choose a lesson

| Lesson | What to investigate | Spoken change |
|---|---|---|
| Cart backup | When two names point to one list | “Make it a copy” |
| The missing readings | Where a loop loses earlier readings | “Move the reset outside the loop” |
| Which benches get a visit? | Where a `range` stops | “Include the stop” |
| The backup changed | Why two outer lists can share an inner row | “Copy each row” |
| A growing array · JavaScript | Assignment shares an array while spread copies its elements | “Make a spread copy” |
| A vector backup · C++ | Vector assignment copies a value while a reference shares it | “Use a reference” |
| The overflowing card · CSS | Padding and borders affect the outside width | “Switch to border-box” |
| Teach the coach · JavaScript | Const fixes a binding without freezing array contents | “Try reassignment with let” |

**Guided lab** lets you work at your own pace. **Timed thinking** displays a 60-second countdown during the prediction and fresh challenge. When the clock runs out, you can keep thinking. Elapsed time does not affect the result.

### Try Cart backup

1. Read the code and predict the number of items in `cart`. Speak your reason in English or Hinglish. For example, try “Ek, kyunki backup alag copy hai.” Review the transcript and send it. Confirm the interpretation or correct it.
2. Use the replay to see which names point to the same list. Say “make it a copy” to compare the original code with `backup = cart.copy()`. Both versions print the length of `backup`. Check what happens to `cart` in each version.
3. Say “next” to try the unseen `scores` example. Predict the two printed numbers in order and explain what the item update and the subsequent assignment do. The summary checks the output and explanation separately.

### Use voice

Press **Speak your answer**, finish your thought, review the transcript and press **Send**. Optionally enable **Send after a short pause** to send a final microphone transcript after roughly two seconds without new speech results. The coach asks you to confirm its reading of the prediction and reason before revealing feedback. Say “haan” to confirm or give a correction. **Hear this question** speaks the current prompt when browser speech synthesis is available.

Microphone recognition depends on browser support and microphone permission on HTTPS or localhost. The browser's speech provider may use the network and process audio remotely. You can also focus the answer box, dictate with Wispr Flow, or type. For Roman-script Hindi mixed with English, select Hinglish in Flow. [Wispr Flow language setup](https://docs.wisprflow.ai/articles/3191899797-Use-Flow-with-multiple-languages)

### Review a completed lesson

**My thinking journal** keeps the latest 100 completed sessions in this browser's local storage. Each entry holds your confirmed claims, results and revision note. Revisit starts a new attempt. Export copies the journal as JSON or downloads it when clipboard access is unavailable. The completion screen can also export one lesson and its turn history.

The active session uses a separate server-side record. The browser saves a bearer credential so it can reconnect to that session after a refresh. The server stores submitted text, including clarification and correction turns. Clearing this site's browser storage removes the local journal and credential. Server-side session data persists in the configured database.

## How the prototype works

- **Execution.** Each of the eight lessons includes an initial program, a comparison program and a fresh challenge. Python, JavaScript, and C++ snapshots come from their native runtimes. Frames capture executed lines, values, object identities, and printed output. CSS fixtures contain box-model calculations with a separately measured browser preview. Display scaling may round CSS borders to device pixels. The JavaScript generator also verifies the native TypeError caught in the reverse viva.
- **Reasoning.** The server interprets short answers with a lesson-specific set of number, correction, and reasoning patterns. It asks for clarification when the expected claim cannot be extracted and requests confirmation before showing the trace. Free-form explanations outside this vocabulary may need rephrasing.
- **Storage and hosting.** The Node server uses SQLite. The alternate hosted worker uses a D1 database binding and the same lesson logic. Request IDs and version numbers keep network retries from advancing a session twice. Microphone, dictation, and keyboard input share the same tutoring flow.

## Verify or change the exercises

```sh
npm test
```

The test command builds the hosted worker bundle, then runs the Node API and worker adapter tests. They exercise the eight-lesson catalog across four languages, confirmation and corrections, fresh exercises, session isolation and retry behavior. The Node tests start their own server and temporary database. Worker tests use an in-memory SQLite adapter for the D1 interface. Browser microphone and installed Wispr Flow dictation quality require testing with an actual device and speaker.

To rebuild the lesson snapshots after changing a curated exercise, run:

```sh
python tools/generate_traces.py
```

For the additional language fixtures, use the native runtimes during development.

```sh
node tools/generate_js_traces.mjs
python tools/generate_cpp_traces.py --compiler g++
node tools/generate_css_fixtures.mjs
```

The JavaScript generator executes the fixed snippets in Node.js. The C++ generator compiles and runs instrumented examples using a local C++17 compiler, including object identity assertions. The CSS generator records box-model expectations, and the UI independently measures its rendered previews using `getBoundingClientRect`. Generated snapshots are bundled, so the deployed server and Docker image need only Node.js.

The generator executes the fixed examples, validates their expected printed output and checkpoints, and rewrites the bundled JSON files. The deployed server reads these snapshots directly. No end-user code execution is required.
