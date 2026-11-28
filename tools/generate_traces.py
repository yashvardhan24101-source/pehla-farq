"""Generate verified traces for the fixed Python lessons shipped with Pehla Farq."""

from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
import sys


LESSONS = (
    {
        "id": "alias",
        "title": "Cart backup",
        "source": "cart = [1]\nbackup = cart\nbackup.append(2)\nprint(len(backup))",
        "prompts": {
            "en": "What prints? After line 3, what is in cart, and why?",
            "hinglish": "Kya print hoga? Line 3 ke baad cart mein kya hoga, aur kyun?",
        },
        "checkpoints": [{"line": 3, "variable": "cart", "expected": [1, 2]}],
        "misconceptions": [
            {"id": "assignment-copies", "reason": "Assignment creates a separate list."}
        ],
        "output": "2",
    },
    {
        "id": "copy",
        "title": "Cart backup, second version",
        "source": "cart = [1]\nbackup = cart.copy()\nbackup.append(2)\nprint(len(backup))",
        "prompts": {
            "en": "What prints? After line 3, what is in cart, and why?",
            "hinglish": "Kya print hoga? Line 3 ke baad cart mein kya hoga, aur kyun?",
        },
        "checkpoints": [{"line": 3, "variable": "cart", "expected": [1]}],
        "misconceptions": [
            {"id": "copy-shares-list", "reason": "The two names still point to the same list."}
        ],
        "output": "2",
    },
    {
        "id": "transfer",
        "title": "Changing a list versus changing a name",
        "source": "scores = [5]\nworking = scores\nworking[0] = 8\nworking = [9]\nprint(scores[0], working[0])",
        "prompts": {
            "en": "What two numbers print, in order? Explain what line 3 and line 4 each do.",
            "hinglish": "Kaun se do numbers print honge, kis order mein? Batao line 3 aur line 4 alag-alag kya karti hain.",
        },
        "checkpoints": [
            {"line": 3, "variable": "scores", "expected": [8]},
            {"line": 4, "variable": "scores", "expected": [8]},
            {"line": 4, "variable": "working", "expected": [9]},
        ],
        "misconceptions": [
            {"id": "mutation-is-local", "reason": "Updating working[0] cannot affect scores."},
            {"id": "rebind-is-shared", "reason": "Assigning a new list to working also changes scores."},
        ],
        "output": "8 9",
    },
    {
        "id": "loops",
        "title": "Lab notebook",
        "source": "for volts in [3, 5]:\n    samples = []\n    samples.append(volts)\nprint(samples)",
        "prompts": {
            "en": "Which readings print? What happens to samples on the second pass?",
            "hinglish": "Kaunse readings print honge? Doosri baar loop chalega tab samples ka kya hoga?",
        },
        "checkpoints": [{"line": 4, "variable": "samples", "expected": [5]}],
        "misconceptions": [
            {"id": "accumulator-survives-reset", "reason": "Both readings stay in the same list across iterations."}
        ],
        "output": "[5]",
    },
    {
        "id": "loops-compare",
        "title": "Lab notebook, second version",
        "source": "samples = []\nfor volts in [3, 5]:\n    samples.append(volts)\nprint(samples)",
        "prompts": {
            "en": "Which readings print after moving the setup line?",
            "hinglish": "Setup line ki jagah badalne ke baad kaunse readings print honge?",
        },
        "checkpoints": [{"line": 4, "variable": "samples", "expected": [3, 5]}],
        "misconceptions": [
            {"id": "outside-initialization-repeats", "reason": "The assignment outside the loop runs on each pass."}
        ],
        "output": "[3, 5]",
    },
    {
        "id": "loops-transfer",
        "title": "Voltage total",
        "source": "for reading in [4, 7]:\n    total = 0\n    total += reading\nprint(total)",
        "prompts": {
            "en": "What number prints? Explain what happens to total at the start of the second pass.",
            "hinglish": "Kaunsa number print hoga? Doosri baar loop shuru hote hi total ka kya hoga?",
        },
        "checkpoints": [{"line": 4, "variable": "total", "expected": 7}],
        "misconceptions": [
            {"id": "sum-survives-reset", "reason": "The second pass adds to the total from the first pass."}
        ],
        "output": "7",
    },
    {
        "id": "range",
        "title": "Lab bench visits",
        "source": "visits = []\nfor bench in range(1, 4):\n    visits.append(bench)\nprint(visits)",
        "prompts": {
            "en": "Which bench numbers print? Explain where the loop stops.",
            "hinglish": "Kaunse bench numbers print honge? Batao loop kahan rukega.",
        },
        "checkpoints": [{"line": 4, "variable": "visits", "expected": [1, 2, 3]}],
        "misconceptions": [
            {"id": "stop-is-included", "reason": "The stop number is included in the range."}
        ],
        "output": "[1, 2, 3]",
    },
    {
        "id": "range-compare",
        "title": "Lab bench visits, second version",
        "source": "visits = []\nfor bench in range(1, 5):\n    visits.append(bench)\nprint(visits)",
        "prompts": {
            "en": "Which bench numbers print with 5 as the stop argument?",
            "hinglish": "Stop argument 5 ho toh kaunse bench numbers print honge?",
        },
        "checkpoints": [{"line": 4, "variable": "visits", "expected": [1, 2, 3, 4]}],
        "misconceptions": [
            {"id": "stop-is-included", "reason": "The stop number is included in the range."}
        ],
        "output": "[1, 2, 3, 4]",
    },
    {
        "id": "range-transfer",
        "title": "Every other lab bench",
        "source": "visits = []\nfor bench in range(2, 8, 2):\n    visits.append(bench)\nprint(visits)",
        "prompts": {
            "en": "Which bench numbers print, in order? Explain what the last two range arguments do.",
            "hinglish": "Kaunse bench numbers kis order mein print honge? Range ke aakhri do arguments kya karte hain?",
        },
        "checkpoints": [{"line": 4, "variable": "visits", "expected": [2, 4, 6]}],
        "misconceptions": [
            {"id": "stop-is-included", "reason": "The loop includes 8 because it is reachable in steps of 2."}
        ],
        "output": "[2, 4, 6]",
    },
    {
        "id": "nested",
        "title": "Readings backup",
        "source": "readings = [[3], [5]]\nbackup = readings.copy()\nbackup[0].append(7)\nprint(readings[0])",
        "prompts": {
            "en": "What prints from the original readings? Explain what copy() did to the first row.",
            "hinglish": "Original readings se kya print hoga? Copy ne pehli row ke saath kya kiya?",
        },
        "checkpoints": [{"line": 3, "variable": "readings", "expected": [[3, 7], [5]]}],
        "misconceptions": [
            {"id": "copy-clones-rows", "reason": "copy() creates independent copies of the inner rows."}
        ],
        "output": "[3, 7]",
    },
    {
        "id": "nested-compare",
        "title": "Readings backup, second version",
        "source": "readings = [[3], [5]]\nbackup = [row.copy() for row in readings]\nbackup[0].append(7)\nprint(readings[0])",
        "prompts": {
            "en": "What prints when every row is copied separately?",
            "hinglish": "Jab har row alag se copy hoti hai, tab kya print hoga?",
        },
        "checkpoints": [{"line": 3, "variable": "readings", "expected": [[3], [5]]}],
        "misconceptions": [
            {"id": "row-copies-share-rows", "reason": "Copying each row leaves the inner list objects shared."}
        ],
        "output": "[3]",
    },
    {
        "id": "nested-transfer",
        "title": "Draft marks",
        "source": "marks = [[6], [8]]\ndraft = marks.copy()\ndraft[0] = [9, 10]\nprint(len(marks[0]))",
        "prompts": {
            "en": "What number prints? Explain what replacing the first row of draft does to marks.",
            "hinglish": "Kaunsa number print hoga? Draft ki pehli row replace karne se marks par kya asar padega?",
        },
        "checkpoints": [{"line": 3, "variable": "marks", "expected": [[6], [8]]}],
        "misconceptions": [
            {"id": "row-replacement-mutations", "reason": "Replacing an entry in the copied outer list changes the original outer list."}
        ],
        "output": "1",
    },
)


def run_lesson(lesson):
    """Capture post-line snapshots from CPython, retaining each object's identity."""
    source = lesson["source"]
    source_lines = source.splitlines()
    code = compile(source, f"<lesson:{lesson['id']}>", "exec")
    capture = StringIO()
    identities = {}
    frames = []
    previous_line = None

    def on_lesson_event(frame, event, _arg):
        nonlocal previous_line
        if event in {"line", "return"} and previous_line is not None:
            variables = {}
            objects = {}
            edges = {}
            scalars = {}

            def snapshot(value):
                reference, _ = identities.setdefault(
                    id(value), (f"list{len(identities) + 1}", value)
                )
                if reference in objects:
                    return reference
                objects[reference] = []
                for index, item in enumerate(value):
                    if isinstance(item, list):
                        child = snapshot(item)
                        edges.setdefault(reference, {})[index] = child
                        item = objects[child]
                    objects[reference].append(item)
                return reference

            for name, value in frame.f_locals.items():
                if isinstance(value, list):
                    variables[name] = snapshot(value)
                elif isinstance(value, int):
                    scalars[name] = value
            result = {
                "line": previous_line,
                "source": source_lines[previous_line - 1],
                "variables": variables,
                "objects": objects,
                "output": capture.getvalue().rstrip("\n"),
            }
            if edges:
                result["edges"] = edges
            if scalars:
                result["scalars"] = scalars
            # A comprehension may emit several line events before assigning its result.
            if frames and frames[-1]["line"] == previous_line:
                frames[-1] = result
            else:
                frames.append(result)
        if event == "line":
            previous_line = frame.f_lineno
        return on_lesson_event

    def target(frame, event, _arg):
        if event == "call" and frame.f_code is code:
            return on_lesson_event
        return None

    prior_trace = sys.gettrace()
    try:
        with redirect_stdout(capture):
            sys.settrace(target)
            # Only execute the fixed lesson source from this file at build time.
            exec(code, {"__builtins__": {"len": len, "print": print, "range": range}})
    finally:
        sys.settrace(prior_trace)

    output = capture.getvalue().rstrip("\n")
    if output != lesson["output"]:
        raise ValueError(f"{lesson['id']}: unexpected Python output {output!r}")
    for checkpoint in lesson["checkpoints"]:
        state = next(frame for frame in frames if frame["line"] == checkpoint["line"])
        variable = checkpoint["variable"]
        value = (
            state["objects"][state["variables"][variable]]
            if variable in state["variables"]
            else state["scalars"][variable]
        )
        if value != checkpoint["expected"]:
            raise ValueError(f"{lesson['id']}: unexpected checkpoint value {value!r}")
    return {**lesson, "trace": frames}


def main():
    destination = Path(__file__).resolve().parent.parent / "lessons"
    destination.mkdir(exist_ok=True)
    for lesson in LESSONS:
        result = run_lesson(lesson)
        fixture = destination / f"{lesson['id']}.json"
        fixture.write_text(
            json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )


if __name__ == "__main__":
    main()
