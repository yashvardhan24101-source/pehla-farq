# Pehla Farq

A Python practice lab for beginners who think aloud in English or Hinglish. Choose a lesson, explain a prediction, confirm what the coach heard, and inspect a replay from Python. A spoken code change lets you test your explanation before trying a fresh example.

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

**Guided lab** lets you work at your own pace. **Viva practice** displays a 60-second countdown during the prediction and fresh challenge. When the clock runs out, you can keep thinking. Elapsed time does not affect the result.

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

- **Execution.** Each of the four lessons includes an initial program, a comparison program and a fresh challenge. The twelve JSON files contain snapshots from actual CPython execution. Frames capture the executed line, variable values, list identities, and printed output.
- **Reasoning.** The server interprets short answers with a lesson-specific set of number, correction, and reasoning patterns. It asks for clarification when the expected claim cannot be extracted and requests confirmation before showing the trace. Free-form explanations outside this vocabulary may need rephrasing.
- **Storage and hosting.** The Node server uses SQLite. The alternate hosted worker uses a D1 database binding and the same lesson logic. Request IDs and version numbers keep network retries from advancing a session twice. Microphone, dictation, and keyboard input share the same tutoring flow.

## Verify or change the exercises

```sh
npm test
```

The test command builds the hosted worker bundle, then runs the Node API and worker adapter tests. They exercise the four-lesson catalog, confirmation and corrections, fresh exercises, session isolation and retry behavior. The Node tests start their own server and temporary database. Worker tests use an in-memory SQLite adapter for the D1 interface. Browser microphone quality requires testing with an actual device and speaker.

To rebuild the lesson snapshots after changing a curated exercise, run:

```sh
python tools/generate_traces.py
```

The generator executes the fixed examples, validates their expected printed output and checkpoints, and rewrites the bundled JSON files. The deployed server reads these snapshots directly. No end-user code execution is required.
