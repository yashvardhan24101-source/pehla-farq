# Original implementation scope

Prepared 29 November 2026 for the supplied Round 2 requirement of about 300+ lines of original hackathon implementation.

This is an AI-assisted implementation developed during the hackathon. It contains custom lesson logic, native-runtime exercise fixtures, persistence, voice flow and a student interface. The count below excludes JSON fixtures, third-party dependencies, presentation artifacts and generated Worker output. It is a nonblank source-line count, not an organizer certification of originality.

| Source file | Nonblank lines | Role |
|---|---:|---|
| `server/tutor.mjs` | 493 | Curated tutoring states, number/reason interpretation, confirmation and transfer |
| `server.mjs` | 158 | Node HTTP API, SQLite persistence and session access |
| `worker/handler.mjs` | 96 | Hosted D1 adapter |
| `public/app.js` | 672 | Interactive lab and lesson rendering |
| `public/voice-viva.mjs` | 74 | Half-duplex spoken conversation and cancellation |
| `public/doubt-clinic.mjs` | 124 | Guided help-request worksheet |
| `public/student-hub.mjs` | 153 | Planner, notebook and recall queue |

Selected custom modules total **1,770 nonblank lines**. The tutoring engine alone has 493 nonblank lines.

Git history starts on 28 November 2026 and records the implementation work. UI references are documented in UI-RESEARCH.md. The app uses the Node runtime and browser APIs; it does not ship a third-party starter app with cosmetic-only changes. Runtime and font licences remain those of their respective providers.

Judges should assess the source and commit history. The line count does not prove originality, quality, manual authorship, real-student validation or hackathon eligibility on its own.
