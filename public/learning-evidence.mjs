// These views consume confirmed server evidence, never infer a grade from speech.
export function diagnosisFor(session) {
  if (session?.stage !== 'replay' || !session.trace?.evidence || !session.initialClaim) return null;
  const evidence = session.trace.evidence;
  const matched = evidence.outputCorrect && evidence.reasonCorrect;
  return {
    line:session.trace.line, focusIndex:session.trace.focusIndex,
    title:matched ? session.kind === 'reverse-viva' ? 'Your correction holds up.' : 'Your explanation held up.' : evidence.outputCorrect ? 'Right number. Revisit the reason.' : 'Put your explanation to the test.',
    quote:session.initialClaim.quote,
    fact:evidence.fact || `Line ${evidence.bindingLine} binds both names to the same list. The append on line ${evidence.observationLine} changes that shared list.`,
    outputCorrect:evidence.outputCorrect,reasonCorrect:evidence.reasonCorrect
  };
}

export function replayCommand(text) {
  const command = text.toLowerCase().normalize('NFKC').replace(/[.!?।]/g,'').replace(/\s+/g,' ').trim();
  if (/^(?:previous step|step back|go back one step|pichla step|पिछला स्टेप)$/.test(command)) return 'previous';
  if (/^(?:next step|step forward|agla step|अगला स्टेप)$/.test(command)) return 'next';
  if (/^(?:first step|start of trace|pehla step|पहला स्टेप)$/.test(command)) return 'first';
  if (/^(?:last step|end of trace|aakhri step|आखिरी स्टेप)$/.test(command)) return 'last';
  if (/^(?:show the difference|show difference|show the checkpoint|farq dikhao|फर्क दिखाओ)$/.test(command)) return 'checkpoint';
  return null;
}

export function relatedLessons(id) {
  const group = ['alias','js-references','cpp-values'];
  return group.includes(id) ? group.filter(value => value !== id) : [];
}
