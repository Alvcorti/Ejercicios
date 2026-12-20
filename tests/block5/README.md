# Block 5 (P1) · Say when Match Observation uses the saved copy

Audit of 18 Dec 2026: if the Match Observation Drills tab couldn't be read, Post-Game silently used the bundled copy
(158 options against 219 in the sheet; 223 on 20 Dec). U11-U12 Build play, Watch 1, Consistent went from
Build-Up Using Designated Zones (Game-like) to 3v1 Possession Transfers (Simpler) without a word.

Fix (match-observation.js): the origin of the cards and of the drill options is recorded separately (sheet with the
time it was read, or saved copy with the date of its export when known, and the reason). A saved copy is said next to
what it affects: above the card for cards (Pre-Game and Post-Game), inside the suggestions for drill options. Retry
reads only the failed tabs again; notes, ratings, focus and priority stay. If the suggestion changes after a retry or a
library refresh, a note says from what to what, and that a block already in the next session stays until the coach
changes it (fsc-s-pin is never touched). The library keeps its own line. Pre-Game still shows only the two behaviours.

Process (tools/update_match_obs_backup.py, README › Saved copy): from approved CSV exports, compare option by option
(card + watch + drill: added, removed, level, rule, question, order within each behaviour) and cards; check hidden or
missing exercises and age against the library export; errors stop the update; --write rewrites
match-observation-data.js with the export dates. Run on 20 Dec: 65 options added (the 61 of 18 Dec and the 4 of block
4), nothing removed or changed; 33 options point to hidden exercises (as in the audit); 2 age mismatches, both hidden.

Run with the local server on 8765 (tests/audit-8/serve.py):
- `python3 check_block5.py main` reproduces the silent fallback on the published code (8 fails).
- `python3 check_block5.py` — 46 checks: all sources answer; recommendations fail with the old copy (the audited case),
  retry while failing, recovery with the change note and the block kept; recommendations fail with the new copy (dated,
  same suggestion as the sheet); cards fail (Pre and Post) and recover; library fails and recovers; everything fails.
  In every case: the origin of each source is true, no hidden drill is offered, the own priority can be written.
- `python3 check_tool.py` — 8 checks of the update tool on modified exports (dry runs only).

Revert: `git revert <commit>` (match-observation.js, match-observation-data.js, the ?v= numbers in
match-observation.html and content-check.html, tools/update_match_obs_backup.py, README.md and this folder).
