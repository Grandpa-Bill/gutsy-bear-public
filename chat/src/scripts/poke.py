"""Draws Gutsy Bear with a line in his speech bubble.

poke.py          a random joke; none repeats until all have had a turn
poke.py say      the line given on standard input, or after "say"
poke.py word     a Chinook Jargon word for him to use, or "none"
poke.py chief    what he says about Chief Skuhm-heest
poke.py list     every joke
"""

import json
import random
import sys
import tempfile
import textwrap
from datetime import date
from itertools import zip_longest
from pathlib import Path

LINES = json.loads(
    (Path(__file__).parent.parent / "assets" / "lines.json").read_text("utf-8")
)
# What has been said so far. It lasts as long as the conversation's computer does.
MEMORY = Path(tempfile.gettempdir()) / "gutsy-bear-said.json"
BUBBLE = 26
WORD_CHANCE = 0.5


def recall():
    try:
        said = json.loads(MEMORY.read_text("utf-8"))
        return {"jokes": list(said["jokes"]), "words": list(said["words"])}
    except (OSError, ValueError, KeyError, TypeError):
        return {"jokes": [], "words": []}


def remember(said):
    try:
        MEMORY.write_text(json.dumps(said), "utf-8")
    except OSError:
        pass  # He may repeat himself, but he still talks.


def draw(text):
    rows = [
        row
        for line in text.strip().splitlines()
        for row in textwrap.wrap(line, BUBBLE) or [""]
    ]
    width = max(map(len, rows), default=0)
    bubble = [
        f"╭{'─' * (width + 2)}╮",
        *(f"│ {row.ljust(width)} │" for row in rows),
        f"╰{'─' * (width + 2)}╯",
    ]
    bear = LINES["art"]
    # The shorter of the two sits on the ground line of the taller.
    height = max(len(bubble), len(bear))
    bubble = [""] * (height - len(bubble)) + bubble
    bear = [""] * (height - len(bear)) + bear
    return "\n".join(
        f"{b.ljust(width + 4)} {g}".rstrip() for b, g in zip_longest(bubble, bear)
    )


def joke():
    season = {12: LINES["christmas"], 1: LINES["january"]}.get(date.today().month, [])
    jokes = LINES["jokes"] + season
    said = recall()
    fresh = [one for one in jokes if one not in said["jokes"]]
    if not fresh:
        last = said["jokes"][-1]
        said["jokes"] = []
        fresh = [one for one in jokes if one != last]
    pick = random.choice(fresh)
    said["jokes"].append(pick)
    remember(said)
    return pick


def word():
    if random.random() >= WORD_CHANCE:
        return "none"
    name, meaning, english = random.choice(LINES["words"])
    said = recall()
    lines = [f"Word: {name}", f"Meaning: {meaning}"]
    if name not in said["words"]:
        said["words"].append(name)
        remember(said)
        lines.append(f"Note: ({name[0].upper()}{name[1:]}: Chinook for {english}.)")
    return "\n".join(lines)


def main(args):
    command = args[0].lower() if args else "joke"
    if command in ("joke", "poke"):
        return draw(joke())
    if command == "say":
        return draw(" ".join(args[1:]) or sys.stdin.read())
    if command == "word":
        return word()
    if command == "chief":
        return draw(random.choice(LINES["chief"]))
    if command == "list":
        every = LINES["jokes"] + LINES["christmas"] + LINES["january"]
        return "\n".join(
            f"{i}. {one.replace(chr(10), ' / ')}" for i, one in enumerate(every, 1)
        )
    return __doc__.strip()


if __name__ == "__main__":
    for stream in (sys.stdin, sys.stdout):
        stream.reconfigure(encoding="utf-8")
    print(main(sys.argv[1:]))
