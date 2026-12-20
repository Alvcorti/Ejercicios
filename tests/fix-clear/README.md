# Block 1 (P0) · Clear draft only clears the draft it was armed on

Audit of 18 Dec 2026: the first press of Clear draft remembered only the time. A second press within 4 s cleared
whatever draft was on screen at that moment, even after changing game or card.

Fix (match-observation.js): the confirmation stores the exact storage key of the draft and its expiry. The second
press clears only if the key is the same and the 4 s have not run out. It is cancelled (button text and message
restored) when it runs out and on any change of team, date, game, opponent, age group, phase, principle, card or
view, on back/forward, on returning to the page from the browser cache, and whenever the buttons are rebuilt. A timer
from an older confirmation checks that it is still the current one before cancelling. Draft keys are unchanged.

Run with the local server on 8765 (tests/audit-8/serve.py):
- `python3 check_clear.py main` reproduces the bug on the published code (20 fails on 18-20 Dec 2026).
- `python3 check_clear.py` checks the fix (52 checks).

Data: fictitious team "Test FC (fictitious)" and notes; a fresh browser profile per case; the three sheet tabs are
served from the local copies in this folder (lib.json, cards.json, drills_after.json). Nothing is written to the sheet.

Revert: `git revert <commit>` (only match-observation.js, the ?v= number in match-observation.html and this folder).
