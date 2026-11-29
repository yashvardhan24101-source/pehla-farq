# Pitch numbers and definitions

Checked 29 November 2026. Population counts, experiment results, project checks and proposed targets are different kinds of evidence. Do not combine them into a claim of student demand or product effectiveness.

| Number in the deck | Definition / date | Evidence and limits |
|---|---|---|
| 12.53 lakh | BTech seats filled across India in AY 2024-25 | AICTE figures reported by The Indian Express on 3 August 2025. Used as an annual-cohort proxy. The article does not establish an exact current 2026 first-year roll count. |
| 40.83 lakh | 40,83,464 engineering and technology UG enrolments in 2022-23, provisional | Ministry of Education, Rajya Sabha answer 2904, 26 March 2025, page 1. Includes all UG years. This is not the count of first-year students. |
| 50% vs 67% | Immediate quiz scores with AI assistance vs without, in a randomized study | Anthropic study published 29 January 2026, 52 mostly junior developers learning unfamiliar Python library Trio. Difference is 17 percentage points, not a 17% relative decline. This is not an Indian first-year student survey or a result from our app. |
| 39 | Passing automated tests for the current app code baseline | See the successful GitHub Actions run linked below. Injected speech events do not measure accent/noise accuracy. |
| 8 / 4 | Complete curated lesson flows / supported coding languages | Python, JavaScript, C++ and CSS. Doubt Clinic can describe other languages but the verified lesson catalog contains only these four. |
| 5 / 0 | Scripted agent walkthroughs / real student trials collected | Simulated text cases only. Zero real audio samples and no measured learning gain. |
| 10 | Proposed first consenting student testers | Recruitment target, not current users. |
| 300 | Planned invitations: 3 colleges x 100 students | Assumption. There are no confirmed college partnerships. |
| 20,000 | Illustrative expansion capacity: 100 colleges x 200 learners | Planning scenario, not a forecast, signed pipeline, addressable demand estimate or current user count. |
| 8/10 and 5/10 | Proposed pilot decision gates: unaided completion and return within 7 days | Targets, not achieved rates. A ten-person pilot cannot establish national adoption or causal learning gains. |
| 0 | Runtime model API keys needed to start the app | No LLM inference service. Docker startup still needs an initial public base-image download. Hosting and external speech/dictation services can have costs or availability limits. |

## Sources

1. [The Indian Express: AICTE BTech intake and seats filled, 3 Aug 2025](https://indianexpress.com/article/education/aicte-data-btech-seats-fill-fast-as-computer-science-drives-enrolment-to-eight-year-high-10166287/). This is secondary reporting of AICTE data. The AICTE annual-report endpoint returned HTTP 403 during this check; it was not used as independently retrieved proof of the annual figure.
2. [Ministry of Education: Rajya Sabha question 2904, answered 26 Mar 2025](https://sansad.in/getFile/annex/267/AU2904_iMUurX.pdf?source=pqars). Page 1, undergraduate table, Engineering & Technology row.
3. [Anthropic: How AI assistance impacts the formation of coding skills](https://www.anthropic.com/research/AI-assistance-coding-skills). The study is preliminary, measures immediate comprehension, and does not establish long-term outcomes.
4. [Successful app-code and Docker verification, code baseline 966eeb1](https://github.com/yashvardhan24101-source/pehla-farq/actions/runs/46251658996). Submission packaging adds explicit main-screen and no-secret startup checks to subsequent CI runs.
5. [Simulated student review](SIMULATED-STUDENT-REVIEW.md) and [scripted text outputs](simulated-student-results.json).

No verified percentage of Indian students unable to explain AI-written code is available from these sources. Do not invent one or multiply the whole engineering population by an assumed prevalence and present it as measured demand.
