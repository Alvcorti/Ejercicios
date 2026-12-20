# Block 3 (P1) · The block fixed from Post-Game counts towards the concept

Audit of 18 Dec 2026: Build my session counted only blocks chosen for the concept (kind "match"). The block added from
Post-Game keeps kind "pinned", so 3v2 Build Up + two Build-up exercises showed "Build-up (2 of 3 exercises)" on
screen and in the PDF.

Fix (sessions.js): `conceptCount()` checks every exercise of the plan against the concept (fitsObj), whatever its
origin, and is used by the summary, the "only N of M" warning and the PDF. `kind` still decides where a block comes
from, what can be done with it (no swap for the fixed block) and its tag; the fixed block's tag adds "not <concept>"
when it doesn't work on it, and the summary names it ("1 from your match (not Pressing)"). When the plan is shorter
because the block was removed and more exercises fit, the note says "Your plan has 2 of 3 exercises. Press Generate
again…" instead of claiming that only 2 work on the concept. Behaviour, rule, question and times are unchanged.

Run with the local server on 8765 (tests/audit-8/serve.py):
- `python3 check_pinned.py main` reproduces the audit on the published code (14 fails on 20 Dec 2026).
- `python3 check_pinned.py` checks the fix (44 checks): the real Post-Game → Add to next session flow, the audited plan
  (3 of 3, 48 min work, 4 min breaks), Pressing (2 of 3), 12 → 6 players, swap / Generate again / remove / reload,
  and Pressing with 6 players without a block.

Revert: `git revert <commit>` (sessions.js, the ?v= number in sessions.html and this folder).
