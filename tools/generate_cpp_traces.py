"""Build the fixed C++ exercises and capture snapshots from their execution."""

import argparse
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory


VECTOR_EXAMPLE = """#include <iostream>
#include <vector>
int main() {
    std::vector<int> cart{1};
    auto{reference} backup = cart;
    backup.push_back(2);
    std::cout << cart.size();
}
"""

TRANSFER_EXAMPLE = """#include <iostream>
#include <vector>
void add(std::vector<int> values) {
    values.push_back(9);
}
int main() {
    std::vector<int> scores{6, 8};
    add(scores);
    std::cout << scores.size();
}
"""

# The addresses are observed from real vector references and translated into stable
# names for this execution. Only those names are written to the final fixture.
PROBE = """
#include <initializer_list>
#include <iostream>
#include <utility>
#include <vector>

using Vector = std::vector<int>;
const Vector* caller_scores = nullptr;

void snapshot(
    int line,
    std::initializer_list<std::pair<const char*, const Vector*>> variables
) {
    std::cerr << line;
    for (const auto& variable : variables) {
        std::cerr << '|' << variable.first << ':'
                  << static_cast<const void*>(variable.second) << ':';
        for (int item : *variable.second) {
            std::cerr << item << ',';
        }
    }
    std::cerr << '\\n';
}
"""

VECTOR_OBSERVATIONS = {
    4: 'snapshot(4, {{"cart", &cart}});',
    5: 'snapshot(5, {{"cart", &cart}, {"backup", &backup}});',
    6: 'snapshot(6, {{"cart", &cart}, {"backup", &backup}});',
    7: 'snapshot(7, {{"cart", &cart}, {"backup", &backup}});',
}

TRANSFER_OBSERVATIONS = {
    4: 'snapshot(4, {{"scores", caller_scores}, {"values", &values}});',
    7: 'caller_scores = &scores; snapshot(7, {{"scores", &scores}});',
    8: 'snapshot(8, {{"scores", &scores}});',
    9: 'snapshot(9, {{"scores", &scores}});',
}

LESSONS = (
    (
        {
            "id": "cpp-values",
            "title": "Cart backup in C++",
            "language": "cpp",
            "source": VECTOR_EXAMPLE.replace("{reference}", "").rstrip(),
            "prompts": {
                "en": "What size prints? After line 6, how many items are in cart, and why?",
                "hinglish": "Kya print hoga? Line 6 ke baad cart mein kitne items honge, aur kyun?",
            },
            "checkpoints": [{"line": 6, "variable": "cart", "expected": [1]}],
            "misconceptions": [
                {"id": "vector-assignment-shares", "reason": "The two names refer to the same vector."}
            ],
            "output": "1",
        },
        VECTOR_OBSERVATIONS,
    ),
    (
        {
            "id": "cpp-values-compare",
            "title": "Cart backup with auto&",
            "language": "cpp",
            "source": VECTOR_EXAMPLE.replace("{reference}", "&").rstrip(),
            "prompts": {
                "en": "What size prints after changing auto to auto&? What does the ampersand change?",
                "hinglish": "Auto ki jagah auto& likhne par kya print hoga? Ampersand kya badalta hai?",
            },
            "checkpoints": [{"line": 6, "variable": "cart", "expected": [1, 2]}],
            "misconceptions": [
                {"id": "reference-copies-vector", "reason": "The reference points to a separate vector."}
            ],
            "output": "2",
        },
        VECTOR_OBSERVATIONS,
    ),
    (
        {
            "id": "cpp-values-transfer",
            "title": "Adding a score inside a function",
            "language": "cpp",
            "source": TRANSFER_EXAMPLE.rstrip(),
            "prompts": {
                "en": "What size prints? Explain what passing scores into add does to the caller's vector.",
                "hinglish": "Kya size print hoga? Scores ko add mein pass karne par caller ke vector par kya asar hoga?",
            },
            "checkpoints": [
                {"line": 4, "variable": "values", "expected": [6, 8, 9]},
                {"line": 8, "variable": "scores", "expected": [6, 8]},
            ],
            "misconceptions": [
                {"id": "value-parameter-aliases", "reason": "Adding to the vector parameter also grows the caller's vector."}
            ],
            "output": "2",
        },
        TRANSFER_OBSERVATIONS,
    ),
)


def compile_and_trace(lesson, observations, compiler, temporary):
    """Instrument only authored lines, then parse the actual C++ runtime state."""
    identifier = lesson["id"]
    lines = lesson["source"].splitlines()
    instrumented = [PROBE]
    for number, line in enumerate(lines, start=1):
        instrumented.append(line)
        if number in observations:
            instrumented.append("    " + observations[number])

    instrumented_file = temporary / f"{identifier}.cpp"
    executable = temporary / f"{identifier}.exe"
    instrumented_file.write_text("\n".join(instrumented) + "\n", encoding="utf-8")
    subprocess.run(
        [compiler, "-std=c++17", "-Wall", "-Wextra", "-Werror", str(instrumented_file), "-o", str(executable)],
        check=True,
    )
    process = subprocess.run([str(executable)], capture_output=True, text=True, check=True)
    if process.stdout != lesson["output"]:
        raise ValueError(f"{identifier}: unexpected C++ output {process.stdout!r}")

    identities = {}
    frames = []
    for observation in process.stderr.splitlines():
        line_number, *states = observation.split("|")
        number = int(line_number)
        variables = {}
        objects = {}
        for state in states:
            name, address, items = state.split(":")
            reference = identities.setdefault(address, f"list{len(identities) + 1}")
            variables[name] = reference
            objects[reference] = [int(item) for item in items.split(",") if item]
        frames.append(
            {
                "line": number,
                "source": lines[number - 1],
                "variables": variables,
                "objects": objects,
                "output": process.stdout if "std::cout" in lines[number - 1] else "",
            }
        )
    for checkpoint in lesson["checkpoints"]:
        frame = next(frame for frame in frames if frame["line"] == checkpoint["line"])
        value = frame["objects"][frame["variables"][checkpoint["variable"]]]
        if value != checkpoint["expected"]:
            raise ValueError(f"{identifier}: unexpected checkpoint value {value!r}")
    return {**lesson, "trace": frames}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compiler", default=shutil.which("g++") or "g++")
    parser.add_argument("--scratch", type=Path, help="Optional directory for temporary C++ build files")
    args = parser.parse_args()
    script = Path(__file__).resolve()
    destination = script.parents[1] / "lessons"
    if args.scratch is not None:
        args.scratch.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix="pehla-farq-cpp-", dir=args.scratch) as directory:
        temporary = Path(directory)
        for lesson, observations in LESSONS:
            fixture = compile_and_trace(lesson, observations, args.compiler, temporary)
            (destination / f"{fixture['id']}.json").write_text(
                json.dumps(fixture, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
            )


if __name__ == "__main__":
    main()
