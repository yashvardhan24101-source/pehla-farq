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
            for name, value in frame.f_locals.items():
                if not isinstance(value, list):
                    continue
                reference, _ = identities.setdefault(
                    id(value), (f"list{len(identities) + 1}", value)
                )
                variables[name] = reference
                objects[reference] = value.copy()
            frames.append(
                {
                    "line": previous_line,
                    "source": source_lines[previous_line - 1],
                    "variables": variables,
                    "objects": objects,
                    "output": capture.getvalue().rstrip("\n"),
                }
            )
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
            exec(code, {"__builtins__": {"len": len, "print": print}})
    finally:
        sys.settrace(prior_trace)

    output = capture.getvalue().rstrip("\n")
    if output != lesson["output"]:
        raise ValueError(f"{lesson['id']}: unexpected Python output {output!r}")
    for checkpoint in lesson["checkpoints"]:
        state = next(frame for frame in frames if frame["line"] == checkpoint["line"])
        value = state["objects"][state["variables"][checkpoint["variable"]]]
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
