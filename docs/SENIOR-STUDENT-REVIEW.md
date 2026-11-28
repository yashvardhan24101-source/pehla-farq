# Looking back at first year: a senior-student review

This is a role-based product critique and literature review, not an interview study or a claim that real seniors have validated Pehla Farq.

## The problem selected

A student may know they are stuck but only be able to say “code nahi chal raha,” show a screenshot, or ask for the finished program. A senior or teaching assistant then has to ask for the language, input, expected behavior, observed output and attempts before they can understand the question.

The app already offered verified lessons and a private debugging notebook. The missing handoff was a concrete question that a real person could answer.

## Research supporting the direction

- [Analysis of Novices’ Web-Based Help-Seeking Behavior While Programming, HINTS Lab / SIGCSE 2023](https://isnap.csc.ncsu.edu/home/public/publication/skripchuk-2023-sigcse/) investigates novice help-seeking strategies and barriers. It supports treating help-seeking as a skill, not assuming that giving students search or chat automatically solves it.
- [Admitting you have a problem is the first step, EDM 2022](https://educationaldatamining.org/edm2022/proceedings/2022.EDM-short-papers.52/index.html) examines help requests and coding actions in a CS2 setting. Applying it to first-year engineering is a product hypothesis, not direct validation for this audience.
- [Stack Overflow’s minimal reproducible example guidance](https://stackoverflow.com/help/minimal-reproducible-example) asks question authors to provide concise code as text, expected behavior, actual errors and enough context for another person to reproduce the issue. This is established guidance and prior art, not a unique invention by this project.

## What shipped

**Doubt Clinic: ask like the senior you will become.**

1. Speak the goal and the specific question.
2. Add the language, runtime/compiler, small code example and exact input if relevant.
3. Separate expected behavior, observed output/errors and changes actually tried. Students can honestly say they have not tried a change yet.
4. Use a guided prompt to focus the next missing detail. Conceptual questions can explicitly say no code example is needed.
5. Review context completeness and a plain-text preview. Code indentation and embedded Markdown fences are preserved safely in export.
6. Save the latest draft on the browser, copy the request, or download Markdown. The student decides who receives it.

“Prepare a question” on a notebook entry imports the title, expected and observed behavior, hypothesis and planned next test. It does not pretend the planned next test was already attempted. Linked notebook context can be removed before reusing the form. Existing draft content is kept until the student explicitly chooses to replace it from another note.

## Critique fixes

- Code was initially marked optional but still blocked the next-detail guide. An explicit no-code choice now makes the context applicable to conceptual questions.
- Clinic microphone feedback now appears beside the Clinic form, rather than only in the distant Study kit section.
- Imported hypotheses and planned tests can be unlinked so they do not silently follow a reused question form.
- Draft replacement guidance says to copy or download an older question first. Only one saved draft exists; saving is not an archive.

## Honest boundaries

The worksheet does not run or diagnose arbitrary pasted code. A filled field is not proof that its content is accurate. The checklist measures supplied context only. Reproduction is labelled as a student report and is available only when code and observed behavior are present. No question is automatically posted, emailed or sent to a mentor. There is no live senior-matching service or model-generated senior persona.

## Demo

Start from a student's notebook entry: expected two readings, observed only the final one. Press Prepare a question. Speak the remaining doubt, add a small example and runtime, and describe what was actually tried. Show the preview keeping the hypothesis separate from the attempted fix. Download the request.

The concrete demo outcome is: **a vague doubt becomes a question with enough context to discuss.** This complements the verified coding lab rather than promising an instant answer to every bug.

## Pilot evaluation

With consent, ask a small group of first-year students and volunteer senior students or teaching assistants to compare ordinary help requests with Clinic-assisted requests. Measure whether the recipient can identify the remaining question, which context still needs follow-up, time spent clarifying, and whether the fresher can explain the eventual fix. Record failure cases and missing language coverage. No such evaluation has been completed, and no rank or prize is guaranteed.
