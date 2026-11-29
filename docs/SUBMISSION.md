# Review and recording package

Live demo: https://pehla-farq-lab.rmnphd123.chatgpt.site/

Source: https://github.com/yashvardhan24101-source/pehla-farq

## Product pitch

First-year engineering students can get a program to run without being able to explain it in a lab viva. Pehla Farq asks for a spoken prediction and causal explanation, confirms the interpretation before feedback, then shows the first disagreement against a verified execution trace. The student changes one thing and tests the explanation on a fresh case. A correct number never substitutes for a correct reason.

Voice Viva makes the lab an oral rehearsal: listen, explain, confirm or correct, explore, then transfer. English and Hinglish are supported through browser speech or an installed Wispr Flow dictation path. The prototype uses curated teaching rules and eight verified exercises across Python, JavaScript, C++ and CSS; it is not an arbitrary-code tutor.

## Walkthrough to record, using actual speech

1. **0:00–0:20 — Problem:** “I can copy code, but in my first lab viva I must explain why it behaves that way.” Show the actual code, not only a landing page.
2. **0:20–0:55 — Spoken prediction:** Start Cart backup Voice Viva. Give your own explanation in English/Hinglish. Show the live transcript. Demonstrate an honest correction and explicit confirmation before feedback.
3. **0:55–1:25 — Distinctive moment:** Show a correct output with a wrong reason, or a wrong prediction. Open the Pehla Farq checkpoint and inspect the shared object. Request “make it a copy” and compare.
4. **1:25–1:55 — Fresh case:** Predict the new result and explain mutation vs reassignment. Show separate result and reason checks, including any failure truthfully.
5. **1:55–2:15 — Beyond one demo:** Briefly show C++, CSS browser measurement, Teach the coach and a notebook → Doubt Clinic handoff. Keep the oral-learning loop central.
6. **2:15–2:35 — Evidence and boundaries:** Show automated checks and separately labelled simulated student walkthroughs. State that real student and accent/noise trials are not yet collected. Never describe agents as real student testers.

Adjust duration to the actual signed-in Round 2 rules; this is a recording plan, not a claim about the official video length limit.

## Genuine Wispr Flow build evidence — requires the builder

Use your installed Flow app to dictate an actual development instruction into your editor/app builder. Record the dictation, resulting edit, and running change. Also show Flow dictating into the focused answer box if useful. Avoid exposing account details or secrets. A text script or browser microphone demo is not proof that Flow was used to build. This repository cannot manufacture genuine build footage or retrospective evidence.

## Suggested idea-deck outline

1. A first-year student's lab-viva problem, with a concrete example.
2. Why voice is the task: oral causal explanation and correction.
3. Predict → confirm → trace → change → fresh case.
4. Architecture: browser speech / Flow text entry, deterministic lesson engine, native-runtime fixtures, SQLite or hosted D1.
5. Evidence: actual test results, separately labelled simulated review, zero current recruited participants / real audio samples.
6. Next validation: five consenting students, two settings, honest failures and uncoached follow-up questions.

## Submission checklist

- Public source and accessible deployed link: verify anonymous access after publication.
- Reproducibility: `docker compose up --build`; hosted CI builds the actual image, starts Compose and checks SQLite persistence across restart. Consult the Actions result for the submitted commit.
- Demo video / YouTube URL: **not recorded or uploaded yet**. Use genuine speech and Flow footage.
- Idea deck: outline prepared; final deck/export still needs author review and the portal's required format.
- Real student trial: **not conducted**. Agent simulations are provided, accurately labelled.
- Official Round 2 template, allowed stack, file formats, dates and limits: verify against the participant's signed-in portal. The public Scaler page and dashboard do not establish every current rule. Do not claim full compliance from this checklist alone.

Official public source: https://hackos.scaler.com/wispr/
