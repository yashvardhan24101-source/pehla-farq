# Pehla Farq

A voice-first Python exercise for beginners who explain code in English or Hinglish. Predict what happens to a shopping cart when another name refers to its list. Confirm your explanation, inspect the Python execution, ask to try a copy, and apply the idea to a new example.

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

## Try the lesson

1. Read the code and predict the number of items in `cart`. Speak your reason in English or Hinglish. For example, try “Ek, kyunki backup alag copy hai.” Review the transcript and send it. Confirm the interpretation or correct it.
2. Use the replay to see which names point to the same list. Say “make it a copy” to compare the original code with `backup = cart.copy()`. Both versions print the length of `backup`. Check what happens to `cart` in each version.
3. Say “next” to try the unseen `scores` example. Predict the two printed numbers in order and explain what the item update and the subsequent assignment do. The summary checks the output and explanation separately.

The microphone uses speech recognition provided by the browser. Use a supported browser and allow microphone access on HTTPS or localhost. The browser's speech service may require a network connection and may process the audio remotely. You can also focus the answer box, dictate using Wispr Flow, or type. For Roman-script Hindi and English in Flow, [select Hinglish explicitly](https://docs.wisprflow.ai/articles/3191899797-Use-Flow-with-multiple-languages). The application server receives submitted text and saves session progress in SQLite.

## How the prototype works

- **Execution.** The three bundled lesson variants are published as JSON snapshots from actual CPython runs. Each frame records the source line, names, list identities, values, and printed output after the line executes.
- **Reasoning.** The server interprets short answers with a lesson-specific set of number, correction, and reasoning patterns. It asks for clarification when the expected claim cannot be extracted and requests confirmation before showing the trace. Free-form explanations outside this vocabulary may need rephrasing.
- **Session state.** The server saves progress and protects each session with a bearer token. Request IDs and version numbers keep retries from advancing the lesson twice. The browser sends the learner's words through the same lesson flow for microphone, dictation, and keyboard input.

## Verify or change the exercises

```sh
node --test tests/api.test.mjs
```

The API suite starts its own server and temporary database. It checks corrections, clarification, confirmation, session isolation, retry behavior, persistence after restart, and the fresh exercise.

To rebuild the lesson snapshots after changing a curated exercise, run:

```sh
python tools/generate_traces.py
```

The generator executes the fixed examples, validates their expected printed output and checkpoints, and rewrites the bundled JSON files. The deployed server reads these snapshots directly. No end-user code execution is required.
