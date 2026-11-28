# Repository research and product decisions

Reviewed 29 November 2026. Repository descriptions and examples were inspected through their public GitHub pages. This is a focused comparison, not a census of participants or proof that a feature is globally unique. No code or assets from these projects were copied into this change.

| Project | Relevant evidence | Decision for Pehla Farq |
| --- | --- | --- |
| [Thonny](https://github.com/thonny/thonny) | A Python IDE designed for beginners, with a debugger and program-state inspection. | Step inspection is an established learning pattern. Make the student's confirmed explanation drive the checkpoint and show result/reason separately. |
| [LiveKit Agents](https://github.com/livekit/agents) | A framework for real-time voice agents. | A candidate for a later streamed audio backend. The current prototype retains browser speech and installed Flow dictation, which start without service keys. |
| [LiveKit voice hackathon template](https://github.com/livekit-examples/voice-agent-hackathon) | Requires LiveKit credentials and downloads voice models. GitHub marks this template archived. | Study turn handling and noise-management patterns. Do not migrate the running demo to an archived starter close to submission. |
| [Pipecat](https://github.com/pipecat-ai/pipecat) | Framework for voice and multimodal agents. Its repository includes a BSD 2-Clause license. | A future candidate for replacing the audio transport. Adding a framework alone does not improve the verified tutoring experience. |
| [GallaVoice](https://github.com/U-Gaurav187/GullaVoice/blob/master/README.md) | Its README identifies the Scaler × Wispr Flow hackathon and describes noisy Hindi/Hinglish credit-counter entries, test scenarios and a local fallback. | Noise handling and mixed-language input already appear in participant positioning. Differentiate on a coding explanation checked against execution. README claims were not independently benchmarked. |

The Online Python Tutor repository URL returned an unavailable response during this review. Its public product demonstrates execution visualization, but this pass does not claim its source or reuse terms were verified.

## Implemented from the review

- **Pehla Farq diagnosis:** after confirmation, show the student's exact words, output and reasoning checks, and a button to inspect the relevant verified checkpoint. A correct number with incorrect reasoning receives a distinct diagnosis.
- **Replay by voice:** exact commands such as “previous step”, “next step”, “last step”, and “farq dikhao” navigate the existing trace without saving another tutoring turn. Matching is deliberately strict so ordinary explanations are not mistaken for navigation.
- **Cross-language transfer:** after completing a reference/value lesson, try a new prediction in Python, JavaScript or C++. The next lesson's answers remain hidden until confirmation.
- **Evidence summary:** show first-attempt and fresh-challenge checks separately. These are exercise observations, not a claim of measured learning improvement.
- **Presentation:** larger lesson and conversation text, focus outlines, keyboard submission, and an opt-in walkthrough that uses the real tutoring flow.

## Added after a fresh critique: Teach the coach

The eighth card reverses the viva. The student corrects an explicitly labelled, deliberately wrong claim about JavaScript const. It follows the same confirmation and evidence flow, then compares mutation with reassignment and asks for a fresh caught-error prediction. The Node generator asserts the native TypeError in that fresh example. A verdict without a count and causal explanation requests clarification.

This direction draws on [HypoCompass](https://arxiv.org/abs/2310.05292), which studies novices teaching an agent while practicing debugging. The related [TeachYou paper](https://doi.org/10.1145/3613904.3642349) also explores learning programming by teaching an agent. These systems establish relevant prior work. Pehla Farq's curated reverse viva has not been evaluated for learning gains, and does not claim the agent independently generated a mistake or that students detect arbitrary hallucinations.

## What most strengthens the submission next

### Student and teacher review follow-up

Inspection of the user's existing browser tab confirmed that it still displayed the older seven-card document. Refreshing that same tab loaded all eight cards. The app now shows the filtered experiment count, offers an explicit catalog refresh with visible failure handling, and refreshes the catalog when a tab becomes visible again after 30 seconds. It keeps the current answer and session during catalog refresh.

The teacher critique reproduced an over-generous check: merely stating that const cannot be reassigned had received full reasoning credit for a push question. The tutor now asks why push can change the existing array, and accepts the beginner wording “push changes the contents but the variable still points to the same array.” A regression test covers both behaviors. The comparison note names both edited lines so the change from const to let is distinguished from the change from push to assignment.

1. Run five first-year students through the same lesson. With consent, record task completion, clarification turns, transcript corrections, and fresh-challenge correctness. Report the small sample and failures honestly.
2. Record a real voice demo including one mistaken explanation, one correction, the checkpoint, the spoken code change, and the fresh example. Show actual Wispr Flow use during development as required by the event instructions.
3. Verify the hosted audience before submitting a judge-facing URL. The current Sites demo retains owner-private access. Deploy the public repository to a host the judges can reach or explicitly change its audience.
4. Verify the current official submission instructions and Docker-template requirements in the signed-in dashboard. The public dashboard has preview/test-state content, so it should not be treated as the final authority for prizes or eligibility.

## Boundaries

The tutor uses curated exercises and lesson-scoped language patterns. It does not execute arbitrary student code or offer a general LLM conversation. Browser recognition and installed Wispr Flow audio accuracy require real-device testing. No winner status or superiority is inferred from public repositories, and a prize or rank cannot be guaranteed.
