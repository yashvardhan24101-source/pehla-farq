# Pehla Farq as a student product

Positioning: **Your first-year programming lab companion. Plan the lab, explain the code, keep the discovery.**

The initial audience is a first-year engineering student taking an introductory programming theory/lab course. Courses vary across universities. The product supports a student-entered course label and tasks; it does not claim affiliation, verified syllabus coverage, automatic university timetable access, or support for every engineering subject.

## Evidence and interpretation

| Source | What it supports | Product decision |
| --- | --- | --- |
| [AICTE first-year model curriculum](https://www.aicte.gov.in/sites/default/files/model%20curriculum%20for%201st%20year%20ug.compressed.pdf) | The indexed curriculum lists Programming for Problem Solving theory and lab among first-year subjects. Direct PDF access was restricted during this research. | Start with the programming lab as a focused need. Let students enter other course tasks without claiming that the app teaches those subjects. |
| [UNC Learning Center: Studying 101](https://learningcenter.unc.edu/tips-and-tools/studying-101-study-smarter-not-harder/) | Describes active explanation, working technical problems, distributed practice, and specific study-task planning. | Connect small tasks to experiments and offer recall sessions. The fixed three-day suggestion is a prototype scheduling choice, not an individually validated optimal interval. |
| [CS50 notes on AI](https://cs50.harvard.edu/x/notes/ai/) | Describes talking through a coding problem as rubber-duck debugging. | Add a structured, voice-friendly notebook for a student's own bug and next test. The notebook records hypotheses rather than pretending to diagnose arbitrary code. |
| [HypoCompass](https://arxiv.org/abs/2310.05292) | Explores novices teaching an agent while practising debugging. | Keep Teach the coach as an active explanation exercise. No learning-gain claim is made for this implementation. |

These sources justify design hypotheses. They do not replace interviews or usability tests with our own users.

## A student journey

On Monday, a student enters the real date of their loops lab and sets aside 15 minutes. They link the task to The missing readings. While preparing, they explain why their list only contains the final reading. They inspect the verified example, then write their own expected result, observation, hypothesis and next test in the notebook. After class, they mark the task done. A later visit suggests recalling the explanation based on the latest completed attempt.

## Shipped in this iteration

1. A longer page with sticky section navigation, a personal desk, real local counts and a recommended next experiment.
2. An editable weekly task planner with optional due dates, time estimates, linked practice and completion state.
3. A recall queue derived from the latest journal entry, with failures immediately eligible and successes suggested after three days.
4. A debugging notebook with expected/observed/hypothesis/test fields, edits, self-reported resolution and linked experiments.
5. Browser speech input for task titles and debugging hypotheses, plus normal focused-field Wispr Flow dictation.
6. JSON export of the study kit and links to maintained learning references.
7. Doubt Clinic, added after a senior-student role review: a student can turn a notebook note into a specific question with code, context, actual attempts and honest reproduction status. Read the [review and evidence](SENIOR-STUDENT-REVIEW.md). The app prepares the request but does not send it or match the student with a mentor.

Course, task and notebook data stays in the local browser. Submitted tutoring turns continue to use the lesson server. No new account, model key, institution setup or university integration is required.

## Campus pilot

Recruit a small initial group of 10–20 students from one actual programming course before expanding to other institutions. Ask the course instructor which language, concepts and lab format students actually use. Participation should be voluntary. Collect only the observations needed for the pilot, with students' permission.

During the first session, ask each student to add one genuine upcoming task, complete one coding experiment and write one debugging note. Let them use their own words and preferred input method. Do not supply the fresh answer during measurement.

After seven days, record:

- How many students returned without being prompted during the test session.
- How many completed a real planned task and used the linked experiment.
- How many corrected the transcript or needed clarification.
- Whether students could explain the fresh case, using the app's output and reason checks separately.
- Whether the student found an old debugging note useful in a subsequent lab.
- The reasons for not returning, including missing language coverage or saving friction.

Treat fresh-case checks as exercise evidence. Do not report exam-score improvement, teacher workload reduction or learning gains without an appropriate evaluation.

## Invitation drafts — not sent

Student invitation:

> Preparing for your first programming lab or viva? Pehla Farq lets you explain code aloud, inspect where your prediction differs, plan your next lab and keep the reasoning behind a bug. We're looking for a small student pilot and honest feedback about what helps and what gets in the way.

Instructor invitation:

> We're testing a first-year programming lab companion centred on student explanations and verified examples. Students confirm what the tool heard, inspect execution and try a fresh case. We'd like to pilot it with a small voluntary group from your course, using your actual language and lab topics, and share the limitations as well as observations.

Share through channels where the student or instructor has agreed to receive the invitation. No messages, posts or emails were sent as part of this build.

## Before a public launch

- Choose a public hosting audience explicitly. The current Sites demo retains owner-private access, while the source repository is public. Private deployment alone is not a university-wide launch.
- Validate real-device microphone behavior and Hinglish dictation in quiet and ordinary classroom conditions.
- Pilot C-language coverage if that is what the target course uses. The current eight experiments cover Python, JavaScript, C++ and CSS.
- Decide on accounts, data retention, deletion, backup restore and device sync before promising them. The current student desk is a local-browser pilot with JSON export.
- Keep the first pilot free. Establish repeat usage and an instructor's real need before testing a paid offering. No demand or revenue has been demonstrated.
- Add teacher-managed cohorts only after a pilot establishes which shared information teachers need and what students consent to share.

## Feature priorities after the pilot

First: improve the language and topics the pilot actually needs, backup/restore and local record management. Next: optional account sync and a teacher-managed class space with explicit consent. Later: syllabus mapping based on verified course documents. A general assignment-answer bot, public leaderboards and unsupported university branding are not necessary for the first pilot.
