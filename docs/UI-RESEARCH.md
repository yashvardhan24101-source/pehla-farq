# Frontend polish: decisions and references

Reviewed on 29 November 2026. These are design references, not evidence of educational effectiveness for Pehla Farq. The implementation uses original HTML/CSS and the existing lesson engine; no third-party frontend or brand assets were copied.

## What informed the direction

- [Brilliant's learning approach](https://brilliant.org/faq/) emphasises interacting with problems, reasoning and visual models. Design inference: introduce the actual predict → inspect → fresh-case loop before the wider planner. The hero shows an unanswered code question, not a fabricated chat or completed result.
- [Exercism's getting-started flow](https://exercism.org/docs/using/getting-started) centres exercises, language tracks and getting help. Design inference: keep language and concept visible on cards, and make the next exercise easy to find.
- [Linear's UI refresh](https://linear.app/changelog/2026-03-12-ui-refresh) describes clearer scanning, navigation and focus. Design inference: use restrained surfaces, a consistent type hierarchy, a searchable navigator, and an optional focused workspace.

## Shipped changes

1. An opening screen with a concrete coding question, a primary lab link, an explanatory walkthrough, and accurate counts of four languages / eight exercises.
2. The coding lab appears before the personal desk. The rest of the study tools remain on the page and in navigation.
3. Reworked experiment cards: consistent language labels, readable titles, clear selected states and a distinct Teach the coach card. Hover is supplementary; selection is also conveyed by `aria-pressed`.
4. A navy code pane with light syntax colours, paired with the existing paper/violet coach. Changes and active execution lines retain their indicators.
5. Quick search using Ctrl/Command+K, a visible header button, keyboard navigation, empty-state guidance and links to all study tools. It pauses other dictation before opening. Lesson choices are disabled while a turn saves. Section jumps preserve unfinished text; choosing a new lesson starts a new attempt as before.
6. Focus view hides surrounding study sections without recreating the lesson or clearing an answer. Exit via its button, Escape, or a section selected in quick search. No preference is saved without being asked.
7. Sticky section navigation, a skip link, visible focus styles, responsive controls, larger mobile form text and reduced-motion support. Smallest screens use single-column experiment cards.

## Verification and limits

Browser checks covered 320, 390, 768 and desktop widths; quick search, keyboard opening/selection, no matches, focus view, Viva setup, section jumps and preserving an unfinished prediction. A transformed decorative orbit caused mobile overflow during development and was corrected. Desktop decoration remains visible within the layout.

The existing automated suite verifies lesson semantics, persistence, voice-controller behaviour and exports. These checks do not establish subjective design quality, accessibility conformance or real-student usability. Real microphone/accent/noise validation is still needed, as documented in the pilot kit.

## Interaction finishing pass

The existing visual direction is preserved. A compact lesson cue now follows the actual stage: predict, confirm, inspect, compare, fresh case and reflection. Teach the coach explicitly describes its two comparison edits. A completed lesson puts the two actual submitted explanations side by side with separate output/reason checks and a note for the next lab. A revisit outcome receives a neutral retry mark; completion is not presented as mastery.

The voice icon animates from controller states, not microphone amplitude. It is decorative, not an audio-level meter. Opening the microphone is distinct from listening, which begins only after the browser recognition start event. Cancelling while awaiting microphone start invalidates late callbacks. Hero entrance and stage transitions are restrained and respect reduced-motion preferences.

The latest coach message is scrolled into view after the completion layout settles. This fixes a case where the earlier confirmation could remain visible instead of the final feedback. The mobile search icon has an explicit accessible name, and headline line breaks stay intentional at intermediate widths.

Checks covered a successful alias transfer, a loops transfer with correct output but incorrect reasoning, the reverse-viva comparison, mobile completion layout and microphone startup/cancellation with injected events. The additional controller test brings the automated suite to 39. These are functional and visual checks, not new real-student or speech-accuracy evidence.
