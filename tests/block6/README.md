# Block 6 (P2) · Pass and Move Profiles description and U11-U12 week 3

Audit of 18 Dec 2026, two content points.

## A. Pass and Move Profiles has no description (proposal only, sheet not changed)

Ejercicios tab, row 5, "Pass and Move Profiles": the Descripción column (D) is empty. On 20 Dec it is the only visible
exercise (of 87) without one; "Pass and Move Attack Space" is also empty, but it is hidden and stays out of this block.

The diagram (pass-and-move-profiles.jpg) shows four cones in a diamond (blue at 2 and 5, red at 3 and 4), two poles in
the middle with 6 between them, and every edge drawn twice in the same direction (ball and player): 2 → 6 → 4 → 5 →
3 → 2, so each player follows his pass. The proposed text is in `proposed_description.txt`, written in the format the
library and the session PDF already read (paragraph, blank line, "Coaching Points:", one "- " line per point).

What comes from the diagram: the set-up, the five positions and the route. What is a coaching proposal that the person
responsible should confirm: starting at 2, reversing the direction, and the three coaching points. Nothing is written to
the sheet until that confirmation.

## B. U11-U12 week 3: two tactical topics shown as one

methodology-data.js, curriculum U11-U12, week 3, `tac`: "Defending from the front Playing out of the back" read as a
single phrase in the Session Guide and the Curriculum. It is now "Defending from the front, Playing out of the back",
with the comma used for equal items elsewhere in the data (Physical and Psychosocial). " · " was not used: the Session
Guide reads it as "topic · theme" and would show the first item small, as a subtitle. Only this field changes (deep
comparison of the whole data file against main); the split stays 65 / 20 / 10 / 5. methodology.html loads
methodology-data.js?v=3.

Other entries that look run together (out of this block, not changed): U15-U19 week 6 tactical "Defending in defensive
third Communication", the long lists of U15-U19 weeks 9 and 10, and several Technical subtopics.

## Checks

Run with the local server on 8765 (tests/audit-8/serve.py):
- `python3 check_block6.py main` reproduces the joined text on the published data (6 fails).
- `python3 check_block6.py` — 14 checks: direct link #guide-2-w3, reload, going to week 4 and back, the four
  percentages, every age and week against the data, Curriculum U11-U12 and U9-U10, no JS errors; and, for A, a local
  preview of the card with the proposed text (the library reads a copy of the sheet from `../block5/lib_20dec.json`) and the
  coaching points read as a list by the session PDF rule.
- `python3 preview_shots.py` makes the three Preview_bloque6_*.png images.

Revert B: `git revert <commit>` (methodology-data.js, the ?v= in methodology.html and this folder).
